import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  ChefHat,
  FileSpreadsheet,
  FileText,
  History,
  MessageSquareText,
  Percent,
  QrCode,
  RotateCcw,
  Send,
  ShoppingBag,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import BabariLogo from './BabariLogo';
import BabariLogo3D from './BabariLogo3D';
import { RollingNumber, SpotlightTiltCard } from './WelcomeMotionPrimitives';

const STATEMENT_LINES = [
  'Data toko Anda tersebar di mana-mana.',
  'Catatan lama hanya menampilkan masa lalu.',
  'babari menunjukkan langkah untung berikutnya.',
];

const STATEMENT_WORDS = STATEMENT_LINES.flatMap((line, lineIdx) =>
  line.split(' ').map((word) => ({ word, lineIdx }))
);

const PORTAL_CARDS = [
  {
    id: 'nota',
    title: 'Nota Supplier',
    badgeA: '+15,1%',
    badgeB: '+15,2%',
    valA: 'Rp 184Rb/kg',
    valB: 'Rp 185Rb/kg',
    ox: -425,
    oy: -190,
    dxEntry: -180,
    dyEntry: -80,
    delay: 0,
    rotate: -5,
    floatDur: 4.2,
    floatAmpY: 8,
    tiltX: 3.5,
    tiltY: 4.5,
    kind: 'gauge',
  },
  {
    id: 'qris',
    title: 'POS Kasir QRIS',
    badgeA: '+12,4%',
    badgeB: '+12,6%',
    valA: 'Rp 14,8 Jt',
    valB: 'Rp 14,9 Jt',
    ox: 425,
    oy: -180,
    dxEntry: 180,
    dyEntry: -75,
    delay: 0.018,
    rotate: 4,
    floatDur: 4.7,
    floatAmpY: 10,
    tiltX: 3,
    tiltY: 5,
    kind: 'lineUp',
  },
  {
    id: 'stok',
    title: 'Stok Bahan F&B',
    badgeA: '25 Hari',
    badgeB: '25 Hari',
    valA: 'Rp 1,27 Jt',
    valB: 'Rp 1,27 Jt',
    ox: -435,
    oy: 155,
    dxEntry: -185,
    dyEntry: 70,
    delay: 0.036,
    rotate: 3,
    floatDur: 3.9,
    floatAmpY: 7,
    tiltX: 4,
    tiltY: 4,
    kind: 'wave',
  },
  {
    id: 'potongan',
    title: 'Potongan Aplikasi',
    badgeA: 'Admin 6–8%',
    badgeB: 'Admin 6–8%',
    valA: 'Rp 1,12 Jt',
    valB: 'Rp 1,13 Jt',
    ox: -145,
    oy: 245,
    dxEntry: -90,
    dyEntry: 90,
    delay: 0.054,
    rotate: -3,
    floatDur: 5.1,
    floatAmpY: 11,
    tiltX: 3.5,
    tiltY: 4.5,
    kind: 'lineDown',
  },
  {
    id: 'dapur',
    title: 'Antrean Dapur',
    badgeA: 'Live',
    badgeB: 'Live',
    valA: '48 Pesanan',
    valB: '49 Pesanan',
    ox: 420,
    oy: 170,
    dxEntry: 180,
    dyEntry: 80,
    delay: 0.072,
    rotate: -4,
    floatDur: 4.4,
    floatAmpY: 9,
    tiltX: 4,
    tiltY: 5,
    kind: 'bars',
  },
];

function PortalCardSpark({ kind }) {
  if (kind === 'gauge') {
    return (
      <svg viewBox="0 0 120 46" className="w-full h-10" fill="none" aria-hidden="true">
        <path
          d="M18 40 A42 42 0 0 1 102 40"
          stroke="rgba(255,255,255,0.14)"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <path
          d="M18 40 A42 42 0 0 1 84 11"
          stroke="#FFFFFF"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'lineUp') {
    return (
      <svg viewBox="0 0 140 42" className="w-full h-10" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="portalLineUpFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(255,255,255,0.24)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </linearGradient>
        </defs>
        <path
          d="M4 34 C 20 30, 30 36, 46 24 C 60 14, 74 26, 92 14 C 108 4, 122 14, 136 6 L 136 40 L 4 40 Z"
          fill="url(#portalLineUpFill)"
        />
        <path
          d="M4 34 C 20 30, 30 36, 46 24 C 60 14, 74 26, 92 14 C 108 4, 122 14, 136 6"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'wave') {
    return (
      <svg viewBox="0 0 140 42" className="w-full h-10" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="portalWaveFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(203,213,225,0.22)" />
            <stop offset="100%" stopColor="rgba(203,213,225,0)" />
          </linearGradient>
        </defs>
        <path
          d="M4 26 C 18 10, 32 34, 52 22 C 70 10, 86 30, 106 16 C 118 8, 128 20, 136 12 L 136 40 L 4 40 Z"
          fill="url(#portalWaveFill)"
        />
        <path
          d="M4 26 C 18 10, 32 34, 52 22 C 70 10, 86 30, 106 16 C 118 8, 128 20, 136 12"
          stroke="#CBD5E1"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'lineDown') {
    return (
      <svg viewBox="0 0 140 42" className="w-full h-10" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="portalDownFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(148,163,184,0.20)" />
            <stop offset="100%" stopColor="rgba(148,163,184,0)" />
          </linearGradient>
        </defs>
        <path
          d="M4 10 C 20 14, 30 6, 48 18 C 66 28, 78 16, 98 28 C 114 36, 124 26, 136 33 L 136 40 L 4 40 Z"
          fill="url(#portalDownFill)"
        />
        <path
          d="M4 10 C 20 14, 30 6, 48 18 C 66 28, 78 16, 98 28 C 114 36, 124 26, 136 33"
          stroke="#94A3B8"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <div className="flex items-end justify-between gap-1.5 h-10 pt-1 px-0.5" aria-hidden="true">
      {[28, 40, 34, 52, 46, 68, 82, 96].map((h, bIdx) => (
        <span
          key={bIdx}
          className={`w-2.5 rounded-t-[4px] ${
            bIdx === 7
              ? 'bg-[#60A5FA] shadow-[0_-2px_10px_rgba(59,130,246,0.45)] border-t border-blue-200'
              : bIdx >= 5
                ? 'bg-[#3B82F6]/80'
                : 'bg-slate-400/28'
          }`}
          style={{ height: `${h}%` }}
        />
      ))}
    </div>
  );
}

function ScrubWord({ word, index, total, progress }) {
  const start = 0.19 + (index / total) * 0.29;
  const end = Math.min(0.52, start + 0.055);
  const opacity = useTransform(progress, [start, end], [0.18, 1]);
  const isBrand = word.toLowerCase().includes('babari');
  return (
    <motion.span
      style={{ opacity }}
      className={`inline-block mr-[0.26em] text-white ${
        isBrand ? 'font-bold drop-shadow-[0_0_18px_rgba(96,165,250,0.65)]' : ''
      }`}
    >
      {word}
    </motion.span>
  );
}

function PortalConvergeCard({
  card,
  rawProgress,
  vpScale,
  tickAlt,
  interactive = false,
  paused,
  reducedMotion,
}) {
  const yScale = vpScale < 0.72 ? Math.max(0.76, vpScale * 1.15) : vpScale;
  const tx = card.ox * vpScale;
  const ty = card.oy * yScale;
  const entryX = (card.ox + card.dxEntry) * vpScale;
  const entryY = (card.oy + card.dyEntry) * yScale;
  const d = card.delay;
  const cardWidth = vpScale < 0.6 ? 148 : vpScale < 0.85 ? 182 : 212;

  // Fluid Entry [0.145+d .. 0.30+d] -> Living Parallax [0.30+d .. 0.55] -> Converge [0.55 .. 0.77]
  const rawX = useTransform(
    rawProgress,
    [0.145 + d, 0.3 + d, 0.55, 0.77],
    [entryX, tx, tx * 0.93, 0]
  );
  const rawY = useTransform(
    rawProgress,
    [0.145 + d, 0.3 + d, 0.55, 0.77],
    [entryY, ty, ty * 0.92, 0]
  );
  const rawScale = useTransform(
    rawProgress,
    [0.145 + d, 0.3 + d, 0.55, 0.77],
    [0.86, 1, 1, 0.44]
  );
  const rawRotate = useTransform(
    rawProgress,
    [0.145 + d, 0.3 + d, 0.55, 0.77],
    [card.rotate * 1.45, card.rotate, card.rotate * 0.85, 0]
  );
  const rawOpacity = useTransform(
    rawProgress,
    [0.145 + d, 0.23 + d, 0.71, 0.78],
    [0, 1, 0.92, 0]
  );

  // Butter-smooth weightless spring physics per card
  const x = useSpring(rawX, { stiffness: 90, damping: 22, mass: 0.8 });
  const y = useSpring(rawY, { stiffness: 90, damping: 22, mass: 0.8 });
  const scale = useSpring(rawScale, { stiffness: 90, damping: 22, mass: 0.8 });
  const rotate = useSpring(rawRotate, { stiffness: 90, damping: 22, mass: 0.8 });
  const opacity = useSpring(rawOpacity, { stiffness: 105, damping: 24, mass: 0.7 });

  const allowFloat = !paused && !reducedMotion;

  return (
    <motion.div
      style={{
        x,
        y,
        scale,
        rotate,
        opacity,
        width: `${cardWidth}px`,
        willChange: 'transform, opacity',
      }}
      className={`absolute z-20 ${interactive ? 'pointer-events-auto' : 'pointer-events-none'}`}
    >
      <motion.div
        whileHover={allowFloat ? { scale: 1.055, y: -5 } : undefined}
        transition={{ type: 'spring', stiffness: 260, damping: 20 }}
      >
        <motion.article
          animate={
            allowFloat
              ? {
                  y: [0, -card.floatAmpY, 0],
                  rotateX: [-card.tiltX, card.tiltX, -card.tiltX],
                  rotateY: [-card.tiltY, card.tiltY, -card.tiltY],
                }
              : undefined
          }
          transition={
            allowFloat
              ? {
                  duration: card.floatDur,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }
              : undefined
          }
          style={{ transformPerspective: 900 }}
          className="rounded-[18px] bg-[#0D131F]/88 backdrop-blur-xl border border-white/14 hover:border-[#60A5FA]/45 p-3.5 sm:p-4 shadow-[0_20px_50px_-14px_rgba(0,0,0,0.75)] transition-colors duration-200"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] sm:text-[11px] font-medium text-white/68 truncate">
              {card.title}
            </span>
            <span className="px-1.5 sm:px-2 py-0.5 rounded-full bg-[#1E3A8A]/40 border border-[#60A5FA]/30 text-[9.5px] font-semibold text-blue-100 shrink-0">
              {tickAlt ? card.badgeB : card.badgeA}
            </span>
          </div>
          <div className="mt-1 text-base sm:text-lg font-bold tracking-tight tabular-nums text-white">
            {tickAlt ? card.valB : card.valA}
          </div>
          <div className="mt-2 hidden sm:block">
            <PortalCardSpark kind={card.kind} />
          </div>
        </motion.article>
      </motion.div>
    </motion.div>
  );
}

function PortalConnectorLine({ card, progress }) {
  const pathLength = useTransform(progress, [0.55, 0.71], [0, 1]);
  const opacity = useTransform(progress, [0.54, 0.6, 0.71, 0.77], [0, 0.75, 0.75, 0]);
  const sx = card.ox * 0.93;
  const sy = card.oy * 0.92;
  const cpx = sx * 0.48;
  const cpy = sy * 0.14;
  const d = `M ${sx} ${sy} Q ${cpx} ${cpy} 0 0`;

  return (
    <motion.path
      d={d}
      fill="none"
      stroke="rgba(147, 197, 253, 0.62)"
      strokeWidth="1.8"
      strokeDasharray="6 6"
      style={{ pathLength, opacity }}
    />
  );
}

/**
 * Unified 520vh pinned multi-scene theater:
 * Phase 0 (0.00-0.155): Pinned Hero dissolves smoothly in place (zero horizontal seam).
 * Phase 1 (0.07-0.21): Deep Obsidian -> Navy/Slate-Blue horizon glow swells up.
 * Phase 2 (0.15-0.56): 5 butter-smooth spring cards glide in + word-by-word scrub.
 * Phase 3 (0.55-0.80): Cards converge & tuck behind central babari hub badge.
 * Phase 4 (0.81-1.00): Pure #FFFFFF circular portal floods screen into Light Node Graph.
 */
function UnifiedHeroPortalScrollytelling({
  heroCanvas,
  renderHero,
  paused = false,
  reducedMotion = false,
}) {
  const theaterRef = useRef(null);
  const inView = useInView(theaterRef, { amount: 0.03 });
  const [tickAlt, setTickAlt] = useState(false);
  const [heroInteractive, setHeroInteractive] = useState(true);
  const [cardsInteractive, setCardsInteractive] = useState(false);
  const [vpScale, setVpScale] = useState(() =>
    typeof window !== 'undefined' ? Math.min(1, Math.max(0.42, window.innerWidth / 1180)) : 1
  );

  useEffect(() => {
    const onResize = () => {
      setVpScale(Math.min(1, Math.max(0.42, window.innerWidth / 1180)));
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!inView) return undefined;
    const id = setInterval(() => setTickAlt((v) => !v), 2200);
    return () => clearInterval(id);
  }, [inView]);

  const { scrollYProgress: rawProgress } = useScroll({
    target: theaterRef,
    offset: ['start start', 'end end'],
  });
  const smooth = useSpring(rawProgress, { stiffness: 100, damping: 24, mass: 0.65 });

  useMotionValueEvent(rawProgress, 'change', (v) => {
    const nextHero = v < 0.09;
    const nextCards = v >= 0.17 && v <= 0.64;
    setHeroInteractive((prev) => (prev === nextHero ? prev : nextHero));
    setCardsInteractive((prev) => (prev === nextCards ? prev : nextCards));
  });

  // Phase 0: Pinned Hero dissolve
  const heroCanvasOpacity = useTransform(smooth, [0.01, 0.14], [1, 0]);
  const heroOpacity = useTransform(smooth, [0.015, 0.15], [1, 0]);
  const heroScale = useTransform(smooth, [0.0, 0.155], [1, 0.952]);
  const heroY = useTransform(smooth, [0.0, 0.155], [0, -18]);

  // Phase 1: Horizon glow swell overlapping Hero exit (zero dead black pause)
  const glowOpacity = useTransform(smooth, [0.07, 0.18, 0.74, 0.86], [0, 1, 0.88, 0]);
  const glowY = useTransform(smooth, [0.07, 0.2], ['18%', '0%']);

  // Phase 2: Statement word-by-word scrub
  const textFadeIn = useTransform(smooth, [0.15, 0.21], [0, 1]);
  const textFadeOut = useTransform(smooth, [0.54, 0.6], [1, 0]);
  const textOpacity = useTransform([textFadeIn, textFadeOut], ([a, b]) => Math.min(a, b));
  const textY = useTransform(smooth, [0.15, 0.22, 0.54, 0.6], [16, 0, 0, -10]);
  const textScale = useTransform(smooth, [0.15, 0.22, 0.54, 0.6], [0.97, 1, 1, 0.93]);

  // Phase 3: Central babari singularity
  const haloOpacity = useTransform(smooth, [0.65, 0.74, 0.85, 0.93], [0, 1, 0.72, 0]);
  const haloScale = useTransform(smooth, [0.65, 0.81], [0.6, 1.25]);

  const hubOpacity = useTransform(smooth, [0.66, 0.75, 0.91, 0.98], [0, 1, 1, 0]);
  const hubScale = useTransform(smooth, [0.66, 0.75, 0.89, 0.97], [0.68, 1, 1.05, 0.9]);

  const captionOpacity = useTransform(smooth, [0.7, 0.76, 0.85, 0.9], [0, 1, 1, 0]);
  const captionY = useTransform(smooth, [0.7, 0.76], [10, 0]);

  // Phase 4: White circular portal reveal
  const portalClip = useTransform(
    smooth,
    [0.81, 0.995],
    ['circle(0% at 50% 50%)', 'circle(150% at 50% 50%)']
  );
  const portalOpacity = useTransform(smooth, [0.805, 0.82], [0, 1]);

  let wordCursor = 0;

  return (
    <section id="beranda" ref={theaterRef} className="relative h-[520vh]">
      <div
        id="portal-converge"
        className="sticky top-0 h-screen w-full overflow-hidden flex items-center justify-center bg-[#07090D]"
      >
        {/* Phase 0 Background: Hero Dot-Matrix Floor */}
        <motion.div
          aria-hidden="true"
          style={{ opacity: heroCanvasOpacity, willChange: 'opacity' }}
          className="pointer-events-none absolute inset-0 z-0"
        >
          {heroCanvas}
        </motion.div>

        {/* Phase 1 Background: Deep Navy / Slate-Blue bottom radial atmosphere */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[2]"
          style={{
            opacity: glowOpacity,
            y: glowY,
            willChange: 'transform, opacity',
            background:
              'radial-gradient(ellipse 92% 58% at 50% 103%, rgba(30, 58, 138, 0.60) 0%, rgba(59, 130, 246, 0.24) 46%, transparent 78%)',
          }}
        />

        {/* Phase 0 Foreground: Pinned Hero UI */}
        <motion.div
          style={{
            opacity: heroOpacity,
            scale: heroScale,
            y: heroY,
            willChange: 'transform, opacity',
          }}
          className={`absolute inset-0 z-30 flex flex-col justify-between px-5 sm:px-8 pt-24 pb-10 ${
            heroInteractive ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          {renderHero?.({ progress: smooth, disableFX: false })}
        </motion.div>

        {/* Phase 3: Curved SVG connectors pulling into center (0, 0) */}
        <svg
          viewBox="-520 -340 1040 680"
          className="pointer-events-none absolute inset-0 w-full h-full z-10 hidden sm:block"
          aria-hidden="true"
        >
          {PORTAL_CARDS.map((card) => (
            <PortalConnectorLine key={`conn-${card.id}`} card={card} progress={smooth} />
          ))}
        </svg>

        {/* Phase 2: Word-by-word scroll-scrubbed statement */}
        <motion.div
          style={{
            opacity: textOpacity,
            y: textY,
            scale: textScale,
            willChange: 'transform, opacity',
          }}
          className="relative z-20 max-w-xl px-6 text-center pointer-events-none"
        >
          <h2 className="text-2xl sm:text-4xl lg:text-[42px] font-semibold tracking-[-0.03em] leading-[1.22]">
            {STATEMENT_LINES.map((line, lineIdx) => {
              const words = line.split(' ');
              return (
                <span key={lineIdx} className="block mt-1 first:mt-0">
                  {words.map((word, wIdx) => {
                    const idx = wordCursor;
                    wordCursor += 1;
                    return (
                      <ScrubWord
                        key={`${lineIdx}-${wIdx}`}
                        word={word}
                        index={idx}
                        total={STATEMENT_WORDS.length}
                        progress={smooth}
                      />
                    );
                  })}
                </span>
              );
            })}
          </h2>
        </motion.div>

        {/* Phase 2 & 3: 5 Butter-Smooth Spring Cards */}
        {PORTAL_CARDS.map((card) => (
          <PortalConvergeCard
            key={card.id}
            card={card}
            rawProgress={rawProgress}
            vpScale={vpScale}
            tickAlt={tickAlt}
            interactive={cardsInteractive}
            paused={paused}
            reducedMotion={reducedMotion}
          />
        ))}

        {/* Phase 4: clipPath Pure White Circular Portal Reveal */}
        <motion.div
          aria-hidden="true"
          style={{ clipPath: portalClip, opacity: portalOpacity, willChange: 'clip-path, opacity' }}
          className="pointer-events-none absolute inset-0 z-25 bg-[#FFFFFF]"
        />

        {/* Phase 3: Core Singularity glowing babari badge */}
        <div className="pointer-events-none absolute z-30 flex flex-col items-center gap-3.5">
          <div className="relative flex items-center justify-center">
            <motion.div
              aria-hidden="true"
              style={{
                opacity: haloOpacity,
                scale: haloScale,
                background:
                  'radial-gradient(circle, rgba(59,130,246,0.48) 0%, rgba(212,175,55,0.20) 50%, transparent 74%)',
              }}
              className="absolute w-44 h-44 rounded-full blur-2xl"
            />
            <motion.div
              style={{ opacity: hubOpacity, scale: hubScale }}
              className="relative w-24 h-24 rounded-[26px] bg-[#0B1120] border border-[#3B82F6]/35 shadow-[0_20px_50px_rgba(0,0,0,0.55)] flex items-center justify-center"
            >
              <BabariLogo darkHero compact size="lg" showTagline={false} />
            </motion.div>
          </div>
          <motion.span
            style={{ opacity: captionOpacity, y: captionY }}
            className="text-sm sm:text-base font-semibold tracking-tight text-white drop-shadow"
          >
            Satu sistem F&amp;B terhubung.
          </motion.span>
        </div>
      </div>
    </section>
  );
}

/**
 * Static Hemat / prefers-reduced-motion Statement + Cards fallback.
 */
export function ConnectedModelSection() {
  return (
    <section
      id="portal-converge"
      className="relative py-24 px-5 sm:px-8"
      style={{
        background: 'linear-gradient(180deg, #07090D 0%, #101B33 55%, #FFFFFF 100%)',
      }}
    >
      <div className="max-w-6xl mx-auto flex flex-col items-center gap-10">
        <div className="text-center max-w-2xl">
          <h2 className="text-2xl sm:text-4xl font-semibold tracking-[-0.03em] leading-[1.2] text-white">
            {STATEMENT_LINES.map((line) => (
              <span key={line} className="block mt-1 first:mt-0">
                {line}
              </span>
            ))}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 w-full">
          {PORTAL_CARDS.map((card) => (
            <article
              key={card.id}
              className="rounded-[18px] bg-[#0D131F]/90 border border-white/15 p-4 text-white"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-white/65 truncate">{card.title}</span>
                <span className="px-2 py-0.5 rounded-full bg-[#1E3A8A]/45 text-[9.5px] font-semibold text-blue-100 shrink-0">
                  {card.badgeA}
                </span>
              </div>
              <div className="mt-1.5 text-lg font-bold tabular-nums">{card.valA}</div>
              <div className="mt-2">
                <PortalCardSpark kind={card.kind} />
              </div>
            </article>
          ))}
        </div>

        <div className="flex flex-col items-center gap-3">
          <div className="w-20 h-20 rounded-[22px] bg-[#0B1120] border border-[#3B82F6]/35 shadow-xl flex items-center justify-center">
            <BabariLogo darkHero compact size="md" showTagline={false} />
          </div>
          <span className="text-xs font-semibold text-[#12151C] bg-white/90 px-4 py-1.5 rounded-full border border-[#DCE1E8]">
            Satu sistem F&amp;B terhubung.
          </span>
        </div>
      </div>
    </section>
  );
}

/**
 * HeroToPortalTheater renders the unified pinned sticky scrollytelling stage
 * by default, or clean static Hero + Statement sections in Hemat / reduced-motion mode.
 */
export function HeroToPortalTheater({
  heroCanvas,
  renderHero,
  paused = false,
  reducedMotion = false,
}) {
  if (paused || reducedMotion) {
    return (
      <>
        <section
          id="beranda"
          className="relative min-h-screen flex flex-col justify-between px-5 sm:px-8 pt-24 pb-12 overflow-hidden bg-[#07090D]"
        >
          {heroCanvas}
          <div className="relative z-10 flex-1 flex flex-col justify-between">
            {renderHero?.({ progress: null, disableFX: true })}
          </div>
        </section>
        <ConnectedModelSection />
      </>
    );
  }

  return (
    <UnifiedHeroPortalScrollytelling
      heroCanvas={heroCanvas}
      renderHero={renderHero}
      paused={paused}
      reducedMotion={reducedMotion}
    />
  );
}

const AUTO_CYCLE_ORDER = ['hpp', 'harga', 'omzet', 'kas', 'promo', 'pelanggan'];

const GRAPH_NODES = [
  {
    id: 'harga',
    label: 'Harga Jual',
    badge: '+8,2%',
    impactBadge: 'Harga +8,2%',
    num: 20000,
    prefix: 'Rp ',
    suffix: '',
    decimals: 0,
    formatThousands: true,
    sub: 'Rata-rata penyesuaian menu',
    icon: TrendingUp,
    vizType: 'area',
    curve: 'M4 58 C 22 54, 30 64, 48 48 C 66 32, 82 44, 104 26 C 124 12, 142 22, 176 8',
    downstream: [
      { targetId: 'pelanggan', badge: 'Retensi 97%' },
      { targetId: 'omzet', badge: '+12,4% Omzet' },
    ],
    effects: [
      ['Margin Pulih', '+18,4% Aman', 'positive'],
      ['Dampak Kas', '+Rp 1,49 Jt', 'positive'],
      ['Risiko Churn', '-1,8% Kecil', 'negative'],
    ],
    cx: 112,
    cy: 74,
  },
  {
    id: 'promo',
    label: 'Promo Paket',
    badge: '-13,3%',
    impactBadge: 'Stok Cair +30%',
    num: 130,
    prefix: 'Rp ',
    suffix: ' Rb',
    decimals: 0,
    formatThousands: false,
    sub: 'Auto-bundle stok lambat',
    icon: Percent,
    vizType: 'bars',
    bars: [28, 36, 33, 46, 52, 60, 74, 84, 94],
    curve: 'M4 56 C 24 48, 38 60, 60 40 C 82 22, 102 36, 128 20 C 148 8, 162 18, 176 10',
    downstream: [
      { targetId: 'pelanggan', badge: 'Struk +24%' },
      { targetId: 'kas', badge: '+Rp 575 Rb Kas' },
    ],
    effects: [
      ['Kas Stok Macet', '+Rp 575 Rb', 'positive'],
      ['Putaran Stok', '+64% Cepat', 'positive'],
      ['Diskon Bundling', '-13,3% Terukur', 'negative'],
    ],
    cx: 86,
    cy: 270,
  },
  {
    id: 'hpp',
    label: 'Modal HPP',
    badge: '+15,1%',
    impactBadge: '+15,1% HPP',
    num: 184,
    prefix: 'Rp ',
    suffix: ' Rb',
    decimals: 0,
    formatThousands: false,
    sub: 'Anomali supplier terdeteksi',
    icon: FileText,
    vizType: 'bars',
    bars: [32, 40, 36, 48, 44, 58, 66, 82, 96],
    curve: 'M4 16 C 22 24, 34 12, 54 32 C 74 50, 96 36, 118 52 C 140 66, 158 54, 176 62',
    downstream: [
      { targetId: 'omzet', badge: 'Margin -6,4pp' },
      { targetId: 'kas', badge: 'Kas -Rp 1,1 Jt' },
    ],
    effects: [
      ['Margin Bersih', '7,5% Tipis', 'negative'],
      ['Selisih Pasar', '+11,9% Anomali', 'negative'],
      ['Tindakan AI', 'Perlu Nego', 'gold'],
    ],
    cx: 112,
    cy: 466,
  },
  {
    id: 'pelanggan',
    label: 'Pelanggan',
    badge: '4,2×',
    impactBadge: '342 Struk/mgg',
    num: 342,
    prefix: '',
    suffix: ' Struk',
    decimals: 0,
    formatThousands: false,
    sub: 'Retensi pelanggan mingguan',
    icon: Users,
    vizType: 'area',
    curve: 'M4 54 C 24 62, 42 40, 64 46 C 86 52, 104 24, 128 30 C 148 34, 160 16, 176 10',
    downstream: [
      { targetId: 'omzet', badge: 'Repeat 4,2×' },
      { targetId: 'kas', badge: '+Rp 890 Rb Kas' },
    ],
    effects: [
      ['Nilai Belanja', '+24,0%', 'positive'],
      ['Frekuensi Beli', '+4,2× Minggu', 'positive'],
      ['Sensitivitas Harga', '-2,1% Terkendali', 'negative'],
    ],
    cx: 708,
    cy: 74,
  },
  {
    id: 'omzet',
    label: 'Omzet Kasir',
    badge: '+14,8%',
    impactBadge: '+14,8% POS',
    num: 14.8,
    prefix: 'Rp ',
    suffix: ' Jt',
    decimals: 1,
    formatThousands: false,
    sub: 'Akumulasi QRIS & tunai',
    icon: ShoppingBag,
    vizType: 'area',
    curve: 'M4 62 C 24 50, 38 58, 60 38 C 82 20, 98 34, 122 18 C 144 6, 158 16, 176 6',
    downstream: [{ targetId: 'kas', badge: '+Rp 1,49 Jt Kas' }],
    effects: [
      ['Transaksi QRIS', '+14,8%', 'positive'],
      ['Rata-rata Struk', '+Rp 12.500', 'positive'],
      ['Potongan Admin', '-6,0% Platform', 'negative'],
    ],
    cx: 734,
    cy: 270,
  },
  {
    id: 'kas',
    label: 'Arus Kas',
    badge: '+18,4%',
    impactBadge: '+Rp 1,49 Jt Kas',
    num: 4.82,
    prefix: 'Rp ',
    suffix: ' Jt',
    decimals: 2,
    formatThousands: false,
    sub: 'Potensi untung terlindungi',
    icon: Wallet,
    vizType: 'area',
    curve: 'M4 60 C 26 46, 44 54, 68 34 C 90 18, 110 28, 134 14 C 152 6, 164 12, 176 5',
    downstream: [
      { targetId: 'promo', badge: 'Stok Cair +30%' },
      { targetId: 'hpp', badge: 'Modal 15 SKU Aman' },
    ],
    effects: [
      ['Untung Terlindungi', '+Rp 1,49 Jt', 'positive'],
      ['Kas Stok Cair', '+Rp 575 Rb', 'positive'],
      ['Margin Bersih', '+18,4%', 'positive'],
    ],
    cx: 708,
    cy: 466,
  },
];

function formatCounterValue(val, { prefix = '', suffix = '', decimals = 0, formatThousands = false }) {
  const numStr = formatThousands
    ? Math.round(val).toLocaleString('id-ID')
    : decimals > 0
      ? val.toFixed(decimals).replace('.', ',')
      : String(Math.round(val));
  return `${prefix}${numStr}${suffix}`;
}

/**
 * Fast 550ms cubic ease-out rolling count-up from 30% -> 100% of target value.
 */
function FastInspectorCounter({
  value,
  prefix = '',
  suffix = '',
  decimals = 0,
  formatThousands = false,
  paused = false,
  reducedMotion = false,
  className = '',
}) {
  const [display, setDisplay] = useState(() =>
    formatCounterValue(value, { prefix, suffix, decimals, formatThousands })
  );

  useEffect(() => {
    if (paused || reducedMotion) {
      setDisplay(formatCounterValue(value, { prefix, suffix, decimals, formatThousands }));
      return undefined;
    }

    const from = value * 0.3;
    const duration = 550;
    const start = performance.now();
    let rafId = 0;

    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const curr = from + (value - from) * eased;
      setDisplay(formatCounterValue(curr, { prefix, suffix, decimals, formatThousands }));
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, prefix, suffix, decimals, formatThousands, paused, reducedMotion]);

  return <div className={`tabular-nums ${className}`}>{display}</div>;
}

/**
 * Floating dark pill badge positioned at exact t = 0.5 Bezier midpoint on 820x540 stage.
 */
function FloatingEdgePill({ binding, cx, cy, hubX, hubY, label, reducedMotion }) {
  const x = useTransform(binding.x, (v) => v * 0.5);
  const y = useTransform(binding.y, (v) => v * 0.5);
  const leftPct = ((0.5 * cx + 0.5 * hubX) / 820) * 100;
  const topPct = ((0.5 * cy + 0.5 * hubY) / 540) * 100;

  return (
    <motion.div
      initial={reducedMotion ? false : { scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0.8, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 420, damping: 25 }}
      style={{
        left: `${leftPct}%`,
        top: `${topPct}%`,
        x,
        y,
        translateX: '-50%',
        translateY: '-50%',
      }}
      className="pointer-events-none absolute z-20 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0B1120] text-white text-[11px] font-medium border border-[#3B82F6]/35 shadow-md whitespace-nowrap"
    >
      <span className="w-1.5 h-1.5 rounded-full bg-[#E5C158] shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </motion.div>
  );
}

const PEDESTALS = [
  { id: 'csv', label: 'CSV / Excel', icon: FileSpreadsheet, h: 120, desc: 'Impor menu & modal dalam hitungan detik.' },
  { id: 'wa', label: 'Chat WA', icon: MessageSquareText, h: 88, desc: 'Tempel pesan nota supplier langsung dari WhatsApp.' },
  { id: 'nota', label: 'Nota Supplier', icon: FileText, h: 146, desc: 'Bandingkan kenaikan supplier terhadap tren pasar.' },
  { id: 'pos', label: 'POS Kasir', icon: ShoppingBag, h: 76, desc: 'Transaksi cepat dengan potong stok otomatis.' },
  { id: 'qris', label: 'QRIS', icon: QrCode, h: 78, desc: 'Pembayaran digital & konfirmasi kasir instan.' },
  { id: 'dapur', label: 'Antrean Dapur', icon: ChefHat, h: 138, desc: 'Status pesanan MENUNGGU → DIMASAK → SIAP.' },
  { id: 'telegram', label: 'Telegram Bot', icon: Send, h: 94, desc: 'Kirim draf negosiasi RFQ setelah disetujui.' },
  { id: 'audit', label: 'Audit CSV', icon: History, h: 118, desc: 'Riwayat keputusan & ekspor laporan transparan.' },
];

function makeCurvePath(x1, y1, x2, y2) {
  const midX = (x1 + x2) * 0.5;
  return `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
}

function ScrubPedestalColumn({
  pedestal,
  idx,
  progress,
  isActive,
  disableFX,
  onActivate,
  onDeactivate,
}) {
  const Icon = pedestal.icon;
  const start = idx * 0.06;
  const end = Math.min(1, start + 0.5);
  const scaleY = useTransform(progress, [start, end], [0.15, 1]);
  const opacity = useTransform(progress, [start, Math.min(1, start + 0.38)], [0.15, 1]);
  const y = useTransform(progress, [start, end], [20, 0]);

  return (
    <motion.div
      style={
        disableFX
          ? undefined
          : {
              scaleY,
              opacity,
              y,
              transformOrigin: 'bottom',
              willChange: 'transform, opacity',
            }
      }
      className="flex flex-col items-center"
    >
      <motion.button
        type="button"
        onMouseEnter={() => onActivate(pedestal.id)}
        onMouseLeave={onDeactivate}
        onFocus={() => onActivate(pedestal.id)}
        onBlur={onDeactivate}
        whileHover={disableFX ? undefined : { y: -8 }}
        transition={{ type: 'spring', stiffness: 320, damping: 22 }}
        className="flex flex-col items-center cursor-pointer focus:outline-none group"
      >
        <span
          className={`mb-2.5 w-11 h-11 rounded-full bg-white border flex items-center justify-center shadow-[0_10px_24px_-8px_rgba(18,21,28,0.18)] transition-colors ${
            isActive ? 'border-[#12151C] text-[#12151C]' : 'border-[#DCE1E8] text-[#525866]'
          }`}
        >
          <Icon className="w-4 h-4" aria-hidden="true" />
        </span>
        <div
          className="relative w-16 rounded-b-[14px] border-x border-b border-[#D2D8E2]"
          style={{
            height: `${pedestal.h}px`,
            background:
              'linear-gradient(90deg, #DDE2EA 0%, #FFFFFF 34%, #EEF1F6 68%, #CFD6E0 100%)',
          }}
        >
          <div
            aria-hidden="true"
            className="absolute -top-2.5 inset-x-0 h-5 rounded-[100%] border border-[#DCE1E8]"
            style={{
              background: 'linear-gradient(180deg, #FFFFFF 0%, #E5E9F0 100%)',
            }}
          />
        </div>
      </motion.button>
    </motion.div>
  );
}

/**
 * Video 00:14-00:16 — Autonomous living Connected Model section:
 * 3.2s auto-cycle loop, 3-tier spotlight (Active / Downstream / Dimmed),
 * 3 concentric orbital rings, directional navy-blue/gold marching Bezier curves,
 * floating impact pills, rubber-band draggable nodes, and rich INSPEKTOR card.
 */
export function NodeGraphAndPedestalsSection({ paused = false, reducedMotion = false }) {
  const [activeNodeId, setActiveNodeId] = useState('hpp');
  const [isUserPaused, setIsUserPaused] = useState(false);
  const [activePedestalId, setActivePedestalId] = useState(null);

  const graphAreaRef = useRef(null);
  const pedestalsRef = useRef(null);
  const stageRef = useRef(null);
  const scaleRef = useRef(1);
  const isPointerInsideNodeRef = useRef(false);
  const isDraggingNodeRef = useRef(false);
  const resumeTimeoutRef = useRef(null);

  const isGraphInView = useInView(graphAreaRef, { amount: 0.2 });

  const hubX = 410;
  const hubY = 270;
  const disableFX = paused || reducedMotion;

  // Scroll-scrubbed progress for Part A (Inspektor + 6-Node Orbital Graph)
  const { scrollYProgress: graphProgress } = useScroll({
    target: graphAreaRef,
    offset: ['start 0.90', 'start 0.30'],
  });
  const graphSmooth = useSpring(graphProgress, { stiffness: 90, damping: 22, mass: 0.8 });
  const inspectorX = useTransform(graphSmooth, [0, 1], [-32, 0]);
  const inspectorY = useTransform(graphSmooth, [0, 1], [24, 0]);
  const inspectorOpacity = useTransform(graphSmooth, [0, 0.85], [0.15, 1]);
  const stageScale = useTransform(graphSmooth, [0.08, 1], [0.92, 1]);
  const stageY = useTransform(graphSmooth, [0.08, 1], [24, 0]);
  const stageOpacity = useTransform(graphSmooth, [0.08, 0.9], [0.15, 1]);

  // Scroll-scrubbed progress for Part B (8 Cylindrical 3D Pedestals + Center Podium)
  const { scrollYProgress: pedProgress } = useScroll({
    target: pedestalsRef,
    offset: ['start 0.92', 'center 0.50'],
  });
  const pedSmooth = useSpring(pedProgress, { stiffness: 90, damping: 22, mass: 0.8 });
  const pedHeadY = useTransform(pedSmooth, [0, 0.5], [24, 0]);
  const pedHeadOpacity = useTransform(pedSmooth, [0, 0.45], [0.12, 1]);
  const podiumScale = useTransform(pedSmooth, [0.16, 0.72], [0.9, 1]);
  const podiumOpacity = useTransform(pedSmooth, [0.16, 0.65], [0.2, 1]);
  const podiumY = useTransform(pedSmooth, [0.16, 0.72], [18, 0]);

  useEffect(() => {
    const updateScale = () => {
      if (!stageRef.current) return;
      const w = stageRef.current.getBoundingClientRect().width;
      scaleRef.current = w > 0 ? 820 / w : 1;
    };
    updateScale();
    window.addEventListener('resize', updateScale, { passive: true });
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  useEffect(
    () => () => {
      if (resumeTimeoutRef.current) clearTimeout(resumeTimeoutRef.current);
    },
    []
  );

  // Autonomous 3.2s auto-cycle showcase loop
  useEffect(() => {
    if (!isGraphInView || isUserPaused || paused || reducedMotion) {
      return undefined;
    }

    const id = setInterval(() => {
      setActiveNodeId((prev) => {
        const idx = AUTO_CYCLE_ORDER.indexOf(prev);
        return AUTO_CYCLE_ORDER[(idx + 1) % AUTO_CYCLE_ORDER.length];
      });
    }, 3200);

    return () => clearInterval(id);
  }, [isGraphInView, isUserPaused, paused, reducedMotion]);

  const pauseAutoCycle = (nodeId) => {
    if (resumeTimeoutRef.current) {
      clearTimeout(resumeTimeoutRef.current);
      resumeTimeoutRef.current = null;
    }
    setIsUserPaused(true);
    if (nodeId) setActiveNodeId(nodeId);
  };

  const scheduleResumeAutoCycle = () => {
    if (resumeTimeoutRef.current) clearTimeout(resumeTimeoutRef.current);
    if (!isPointerInsideNodeRef.current && !isDraggingNodeRef.current) {
      resumeTimeoutRef.current = setTimeout(() => {
        setIsUserPaused(false);
      }, 2000);
    }
  };

  // Constant 6 fixed top-level motion value pairs for Rules of Hooks compliance
  const n0x = useMotionValue(0);
  const n0y = useMotionValue(0);
  const n1x = useMotionValue(0);
  const n1y = useMotionValue(0);
  const n2x = useMotionValue(0);
  const n2y = useMotionValue(0);
  const n3x = useMotionValue(0);
  const n3y = useMotionValue(0);
  const n4x = useMotionValue(0);
  const n4y = useMotionValue(0);
  const n5x = useMotionValue(0);
  const n5y = useMotionValue(0);

  const p0 = useTransform([n0x, n0y], ([ox, oy]) =>
    makeCurvePath(GRAPH_NODES[0].cx + ox * scaleRef.current, GRAPH_NODES[0].cy + oy * scaleRef.current, hubX, hubY)
  );
  const p1 = useTransform([n1x, n1y], ([ox, oy]) =>
    makeCurvePath(GRAPH_NODES[1].cx + ox * scaleRef.current, GRAPH_NODES[1].cy + oy * scaleRef.current, hubX, hubY)
  );
  const p2 = useTransform([n2x, n2y], ([ox, oy]) =>
    makeCurvePath(GRAPH_NODES[2].cx + ox * scaleRef.current, GRAPH_NODES[2].cy + oy * scaleRef.current, hubX, hubY)
  );
  const p3 = useTransform([n3x, n3y], ([ox, oy]) =>
    makeCurvePath(GRAPH_NODES[3].cx + ox * scaleRef.current, GRAPH_NODES[3].cy + oy * scaleRef.current, hubX, hubY)
  );
  const p4 = useTransform([n4x, n4y], ([ox, oy]) =>
    makeCurvePath(GRAPH_NODES[4].cx + ox * scaleRef.current, GRAPH_NODES[4].cy + oy * scaleRef.current, hubX, hubY)
  );
  const p5 = useTransform([n5x, n5y], ([ox, oy]) =>
    makeCurvePath(GRAPH_NODES[5].cx + ox * scaleRef.current, GRAPH_NODES[5].cy + oy * scaleRef.current, hubX, hubY)
  );

  const nodeBindings = [
    { x: n0x, y: n0y, path: p0 },
    { x: n1x, y: n1y, path: p1 },
    { x: n2x, y: n2y, path: p2 },
    { x: n3x, y: n3y, path: p3 },
    { x: n4x, y: n4y, path: p4 },
    { x: n5x, y: n5y, path: p5 },
  ];

  const activeIndex = Math.max(0, GRAPH_NODES.findIndex((n) => n.id === activeNodeId));
  const activeNode = GRAPH_NODES[activeIndex];
  const activePath = nodeBindings[activeIndex].path;
  const downstreamMap = new Map(activeNode.downstream.map((d) => [d.targetId, d.badge]));
  const activePedestal = PEDESTALS.find((p) => p.id === activePedestalId);

  return (
    <section
      id="integrasi"
      className="relative bg-gradient-to-b from-[#FFFFFF] via-[#F8FAFC] to-[#F8FAFC] text-[#12151C] py-24 sm:py-32 px-5 sm:px-8"
    >
      <div className="max-w-7xl mx-auto flex flex-col gap-24">
        {/* Part A: Autonomous Living 6-Node Graph + Rich INSPEKTOR Card */}
        <div ref={graphAreaRef} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left INSPEKTOR Card */}
          <motion.div
            style={
              disableFX
                ? undefined
                : {
                    x: inspectorX,
                    y: inspectorY,
                    opacity: inspectorOpacity,
                    willChange: 'transform, opacity',
                  }
            }
            className="lg:col-span-4"
          >
            <SpotlightTiltCard
              dark={false}
              tiltMax={4}
              paused={paused}
              reducedMotion={reducedMotion}
              className="rounded-[24px] bg-white border border-[#E2E6EC] shadow-[0_12px_36px_-18px_rgba(18,21,28,0.14)] overflow-hidden"
            >
            <div className="p-6">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#525866]">
                <span>■ INSPEKTOR</span>
                <span className="inline-flex items-center gap-1.5 text-[#1E3A8A] font-bold">
                  <span
                    className="w-2 h-2 rounded-full bg-[#3B82F6] shadow-[0_0_8px_rgba(59,130,246,0.8)] babari-live-dot"
                    aria-hidden="true"
                  />
                  • LIVE
                </span>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeNode.id}
                  initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="mt-5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-[11px] bg-[#0B1120] text-[#60A5FA] flex items-center justify-center shadow-sm">
                        <activeNode.icon className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <span className="text-sm font-semibold text-[#12151C]">{activeNode.label}</span>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[11px] font-semibold text-[#1E3A8A]">
                      {activeNode.badge}
                    </span>
                  </div>

                  <div className="mt-4 relative">
                    <FastInspectorCounter
                      value={activeNode.num}
                      prefix={activeNode.prefix}
                      suffix={activeNode.suffix}
                      decimals={activeNode.decimals}
                      formatThousands={activeNode.formatThousands}
                      paused={paused}
                      reducedMotion={reducedMotion}
                      className="text-4xl font-bold tracking-tight text-[#12151C]"
                    />
                    <div className="text-xs text-[#525866] mt-1">{activeNode.sub}</div>

                    {/* Sleek modern visualization per node type */}
                    {activeNode.vizType === 'bars' ? (
                      <div
                        className="h-[80px] mt-4 flex items-end justify-between gap-1.5 px-1 border-b border-slate-100"
                        aria-hidden="true"
                      >
                        {activeNode.bars.map((h, i) => (
                          <motion.span
                            key={`${activeNode.id}-bar-${i}`}
                            initial={reducedMotion ? false : { scaleY: 0 }}
                            animate={{ scaleY: 1 }}
                            transition={{
                              duration: 0.42,
                              delay: reducedMotion ? 0 : i * 0.035,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            style={{ height: `${h}%`, transformOrigin: 'bottom' }}
                            className={`w-3.5 rounded-t-md ${
                              i >= 7
                                ? 'bg-[#2563EB] shadow-[0_-2px_10px_rgba(37,99,235,0.3)] border-t border-blue-200'
                                : i === 6
                                  ? 'bg-[#3B82F6]/85'
                                  : i >= 3
                                    ? 'bg-slate-300/85'
                                    : 'bg-slate-200'
                            }`}
                          />
                        ))}
                      </div>
                    ) : (
                      <svg viewBox="0 0 180 76" className="w-full h-[80px] mt-4" fill="none" aria-hidden="true">
                        <defs>
                          <linearGradient id={`insArea-${activeNode.id}`} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="rgba(59, 130, 246, 0.25)" />
                            <stop offset="100%" stopColor="rgba(59, 130, 246, 0)" />
                          </linearGradient>
                        </defs>
                        <motion.path
                          d={`${activeNode.curve} L 176 74 L 4 74 Z`}
                          fill={`url(#insArea-${activeNode.id})`}
                          initial={reducedMotion ? false : { opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.45 }}
                        />
                        <motion.path
                          d={activeNode.curve}
                          stroke="#2563EB"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          initial={reducedMotion ? false : { pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 0.58, ease: [0.22, 1, 0.36, 1] }}
                        />
                      </svg>
                    )}
                  </div>

                  <div className="mt-4 pt-4 border-t border-[#E6E8EC] flex flex-col gap-2">
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#717784]">
                      Efek Berantai
                    </span>
                    {activeNode.effects.map(([label, val, tone]) => (
                      <div
                        key={label}
                        className="flex items-center justify-between px-3 py-2 rounded-[10px] bg-[#F8FAFC] border border-[#E2E8F0] text-xs"
                      >
                        <span className="text-[#525866]">{label}</span>
                        <span
                          className={`font-semibold tabular-nums ${
                            tone === 'positive'
                              ? 'text-[#0284C7]'
                              : tone === 'negative'
                                ? 'text-[#DC2626]'
                                : tone === 'gold'
                                  ? 'text-[#B45309]'
                                  : 'text-[#12151C]'
                          }`}
                        >
                          {val}
                        </span>
                      </div>
                    ))}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </SpotlightTiltCard>
          </motion.div>

          {/* Right Living 6-Node Orbital Graph (Expanded 820x540 — Zero Overlap) */}
          <motion.div
            style={
              disableFX
                ? undefined
                : {
                    scale: stageScale,
                    y: stageY,
                    opacity: stageOpacity,
                    willChange: 'transform, opacity',
                  }
            }
            className="lg:col-span-8 flex flex-col items-center gap-4"
          >
            <div ref={stageRef} className="relative w-full min-h-[540px] h-[540px] hidden sm:block">
              {/* 3 Concentric Faint Radar / Orbital Rings for spatial depth */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[200px] h-[200px] rounded-full border border-slate-200/65 z-0"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[370px] h-[370px] rounded-full border border-dashed border-slate-200/75 z-0"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[540px] h-[540px] rounded-full border border-slate-200/55 z-0"
              />

              <svg
                viewBox="0 0 820 540"
                className="w-full h-full overflow-visible pointer-events-none relative z-10"
                fill="none"
                aria-hidden="true"
              >
                {/* Faint base curves for all 6 nodes */}
                {GRAPH_NODES.map((n, i) => {
                  const isDimmed = n.id !== activeNodeId && !downstreamMap.has(n.id);
                  return (
                    <motion.path
                      key={`base-${n.id}`}
                      d={nodeBindings[i].path}
                      stroke="#E2E8F0"
                      strokeWidth="1.4"
                      strokeOpacity={isDimmed ? 0.45 : 0.9}
                    />
                  );
                })}

                {/* Active Node -> Hub navy-blue marching path */}
                <motion.path
                  d={activePath}
                  stroke="rgba(59, 130, 246, 0.24)"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                />
                <motion.path
                  d={activePath}
                  stroke="#0B1120"
                  strokeWidth="1.8"
                  strokeOpacity="0.2"
                />
                <motion.path
                  key={`active-march-${activeNode.id}`}
                  d={activePath}
                  stroke="#2563EB"
                  strokeWidth="2.5"
                  strokeDasharray="9 19"
                  strokeLinecap="round"
                  initial={disableFX ? undefined : { strokeDashoffset: 28 }}
                  animate={disableFX ? undefined : { strokeDashoffset: 0 }}
                  transition={
                    disableFX ? undefined : { duration: 0.95, repeat: Infinity, ease: 'linear' }
                  }
                />

                {/* Hub -> Each Downstream Node muted gold outward marching paths */}
                {activeNode.downstream.map((ds) => {
                  const targetIdx = GRAPH_NODES.findIndex((n) => n.id === ds.targetId);
                  if (targetIdx < 0) return null;
                  const targetPath = nodeBindings[targetIdx].path;
                  return (
                    <React.Fragment key={`ds-path-${activeNode.id}-${ds.targetId}`}>
                      <motion.path
                        d={targetPath}
                        stroke="rgba(212, 175, 55, 0.22)"
                        strokeWidth="4.5"
                        strokeLinecap="round"
                      />
                      <motion.path
                        d={targetPath}
                        stroke="#D4AF37"
                        strokeWidth="2.2"
                        strokeDasharray="8 18"
                        strokeLinecap="round"
                        initial={disableFX ? undefined : { strokeDashoffset: 0 }}
                        animate={disableFX ? undefined : { strokeDashoffset: 28 }}
                        transition={
                          disableFX ? undefined : { duration: 1.05, repeat: Infinity, ease: 'linear' }
                        }
                      />
                    </React.Fragment>
                  );
                })}
              </svg>

              {/* Floating Impact Pill Badges on Active & Downstream paths */}
              <AnimatePresence>
                <FloatingEdgePill
                  key={`pill-active-${activeNode.id}`}
                  binding={nodeBindings[activeIndex]}
                  cx={activeNode.cx}
                  cy={activeNode.cy}
                  hubX={hubX}
                  hubY={hubY}
                  label={activeNode.impactBadge}
                  reducedMotion={reducedMotion}
                />
                {activeNode.downstream.map((ds) => {
                  const targetIdx = GRAPH_NODES.findIndex((n) => n.id === ds.targetId);
                  if (targetIdx < 0) return null;
                  const targetNode = GRAPH_NODES[targetIdx];
                  return (
                    <FloatingEdgePill
                      key={`pill-ds-${activeNode.id}-${ds.targetId}`}
                      binding={nodeBindings[targetIdx]}
                      cx={targetNode.cx}
                      cy={targetNode.cy}
                      hubX={hubX}
                      hubY={hubY}
                      label={ds.badge}
                      reducedMotion={reducedMotion}
                    />
                  );
                })}
              </AnimatePresence>

              {/* Center babari obsidian-navy hub */}
              <motion.div
                whileHover={disableFX ? undefined : { scale: 1.08 }}
                transition={{ type: 'spring', stiffness: 360, damping: 20 }}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-[22px] bg-[#0B1120] border border-[#3B82F6]/35 shadow-[0_18px_40px_-12px_rgba(11,17,32,0.55)] flex items-center justify-center z-20"
              >
                <BabariLogo darkHero compact size="md" showTagline={false} />
              </motion.div>

              {/* 6 Draggable Three-Tier Spotlight Node Pills */}
              {GRAPH_NODES.map((n, i) => {
                const Icon = n.icon;
                const isActive = n.id === activeNodeId;
                const isDownstream = downstreamMap.has(n.id);
                const isDimmed = !isActive && !isDownstream;

                return (
                  <motion.button
                    key={n.id}
                    type="button"
                    drag={!disableFX}
                    dragSnapToOrigin
                    dragElastic={0.18}
                    dragConstraints={{ top: -36, bottom: 36, left: -46, right: 46 }}
                    onMouseEnter={() => {
                      isPointerInsideNodeRef.current = true;
                      pauseAutoCycle(n.id);
                    }}
                    onMouseLeave={() => {
                      isPointerInsideNodeRef.current = false;
                      scheduleResumeAutoCycle();
                    }}
                    onClick={() => pauseAutoCycle(n.id)}
                    onDragStart={() => {
                      isDraggingNodeRef.current = true;
                      pauseAutoCycle(n.id);
                    }}
                    onDragEnd={() => {
                      isDraggingNodeRef.current = false;
                      scheduleResumeAutoCycle();
                    }}
                    animate={{
                      scale: isActive ? 1.05 : isDimmed ? 0.97 : 1,
                      opacity: isDimmed ? 0.35 : 1,
                    }}
                    whileHover={disableFX ? undefined : { scale: isActive ? 1.07 : 1.05, opacity: 1 }}
                    whileDrag={{ scale: 1.1, opacity: 1, zIndex: 35 }}
                    transition={{ type: 'spring', stiffness: 380, damping: 24 }}
                    style={{
                      x: nodeBindings[i].x,
                      y: nodeBindings[i].y,
                      top: `${(n.cy / 540) * 100}%`,
                      left: `${(n.cx / 820) * 100}%`,
                      translateX: '-50%',
                      translateY: '-50%',
                    }}
                    className={`absolute z-30 inline-flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs font-semibold transition-colors whitespace-nowrap touch-none ${
                      disableFX ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
                    } ${
                      isActive
                        ? 'bg-[#0B1120] text-white border-[#1E3A8A] shadow-[0_14px_30px_-10px_rgba(11,17,32,0.5)]'
                        : isDownstream
                          ? 'bg-[#EFF6FF] text-[#0B1120] border-[#BFDBFE] shadow-[0_8px_22px_-10px_rgba(59,130,246,0.22)]'
                          : 'bg-[#F1F5F9] text-[#64748B] border-[#E2E8F0]'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 pointer-events-none ${
                        isActive
                          ? 'text-[#60A5FA] drop-shadow-[0_0_8px_rgba(96,165,250,0.8)]'
                          : isDownstream
                            ? 'text-[#2563EB]'
                            : 'text-[#64748B]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="pointer-events-none">{n.label}</span>
                    <span
                      className={`text-[10px] pointer-events-none ${
                        isActive
                          ? 'text-[#E5C158]'
                          : isDownstream
                            ? 'text-[#1E3A8A] font-semibold'
                            : 'text-[#717784]'
                      }`}
                    >
                      {n.badge}
                    </span>
                  </motion.button>
                );
              })}
            </div>

            {/* Mobile 2-col 3-tier spotlight pill grid */}
            <div className="grid grid-cols-2 gap-2.5 w-full sm:hidden">
              {GRAPH_NODES.map((n) => {
                const Icon = n.icon;
                const isActive = n.id === activeNodeId;
                const isDownstream = downstreamMap.has(n.id);
                const isDimmed = !isActive && !isDownstream;

                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      pauseAutoCycle(n.id);
                      scheduleResumeAutoCycle();
                    }}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-[14px] border text-xs font-semibold cursor-pointer transition-all ${
                      isActive
                        ? 'bg-[#0B1120] text-white border-[#1E3A8A]'
                        : isDownstream
                          ? 'bg-[#EFF6FF] text-[#0B1120] border-[#BFDBFE]'
                          : isDimmed
                            ? 'bg-[#F1F5F9] text-[#64748B] border-[#E2E8F0] opacity-40'
                            : 'bg-white text-[#12151C] border-[#DCE1E8]'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isActive ? 'text-[#60A5FA]' : isDownstream ? 'text-[#2563EB]' : ''
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{n.label}</span>
                  </button>
                );
              })}
            </div>

            <span className="text-[11px] font-medium text-[#525866] text-center">
              Geser simpul mana saja · Arahkan kursor untuk melacak
            </span>
          </motion.div>
        </div>

        {/* Part B: Integrations Header & 8 Scroll-Scrubbed 3D Brushed-Silver Cylindrical Pedestals */}
        <div ref={pedestalsRef} className="flex flex-col gap-12">
          <motion.div
            style={
              disableFX
                ? undefined
                : {
                    y: pedHeadY,
                    opacity: pedHeadOpacity,
                    willChange: 'transform, opacity',
                  }
            }
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end"
          >
            <div className="lg:col-span-7">
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#525866]">
                ■ Integrasi Operasional
              </span>
              <h2 className="mt-3 text-3xl sm:text-5xl font-bold tracking-[-0.03em] leading-[1.08] text-[#12151C] text-balance">
                Terhubung dengan alat yang sudah dijalankan tim Anda
              </h2>
            </div>
            <p className="lg:col-span-5 text-sm text-[#525866] leading-relaxed lg:text-right">
              CSV/Excel, chat WA nota supplier, kasir QRIS, layar dapur, hingga bot Telegram dalam hitungan menit.
            </p>
          </motion.div>

          <div className="relative pt-10 pb-2 overflow-x-auto">
            <div className="min-w-[780px] flex items-end justify-center gap-3.5 px-4">
              {PEDESTALS.slice(0, 4).map((p, idx) => (
                <ScrubPedestalColumn
                  key={p.id}
                  pedestal={p}
                  idx={idx}
                  progress={pedSmooth}
                  isActive={activePedestalId === p.id}
                  disableFX={disableFX}
                  onActivate={setActivePedestalId}
                  onDeactivate={() => setActivePedestalId(null)}
                />
              ))}

              {/* Center Wide Sculpted Podium with 3D Extruded babari Emblem */}
              <motion.div
                style={
                  disableFX
                    ? undefined
                    : {
                        scale: podiumScale,
                        opacity: podiumOpacity,
                        y: podiumY,
                        transformOrigin: 'bottom',
                        willChange: 'transform, opacity',
                      }
                }
                className="flex flex-col items-center mx-2"
              >
                <div className="mb-1">
                  <BabariLogo3D
                    variant="light"
                    size={74}
                    paused={paused}
                    reducedMotion={reducedMotion}
                  />
                </div>
                <div
                  className="relative w-52 h-16 rounded-b-[20px] border-x border-b border-[#CFD6E0]"
                  style={{
                    background:
                      'linear-gradient(90deg, #D8DFE8 0%, #FFFFFF 36%, #EEF1F6 68%, #CBD3DF 100%)',
                  }}
                >
                  <div
                    aria-hidden="true"
                    className="absolute -top-4 inset-x-0 h-8 rounded-[100%] border border-[#DCE1E8]"
                    style={{
                      background:
                        'radial-gradient(ellipse at center, #FFFFFF 0%, #E6EBF2 68%, #D4DCE6 100%)',
                    }}
                  />
                </div>
              </motion.div>

              {PEDESTALS.slice(4, 8).map((p, idx) => (
                <ScrubPedestalColumn
                  key={p.id}
                  pedestal={p}
                  idx={idx + 4}
                  progress={pedSmooth}
                  isActive={activePedestalId === p.id}
                  disableFX={disableFX}
                  onActivate={setActivePedestalId}
                  onDeactivate={() => setActivePedestalId(null)}
                />
              ))}
            </div>

            <div className="mt-6 text-center text-xs font-medium text-[#525866]">
              {activePedestal ? (
                <span className="text-[#12151C]">
                  <strong>{activePedestal.label}:</strong> {activePedestal.desc}
                </span>
              ) : (
                <span>• 8 alur operasional F&amp;B aktif — arahkan kursor ke sumber</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const DIAL_TABS = [
  { id: 'harga', label: 'Harga Jual', dialLabel: 'Perubahan Harga', defaultVal: 12, min: -20, max: 30 },
  { id: 'hpp', label: 'HPP Bahan', dialLabel: 'Lonjakan HPP', defaultVal: 15, min: -10, max: 30 },
  { id: 'diskon', label: 'Diskon Promo', dialLabel: 'Diskon Bundling', defaultVal: -12, min: -25, max: 0 },
];

const SIM_WAVE_OFFSETS = [0, -6, 4, -8, 6, 10, -5, 7, 11, -3, 8, 4];

/**
 * Generates a smooth organic cubic Bezier SVG path through an array of { x, y } points.
 */
function buildSmoothCurvePath(pts) {
  if (!pts.length) return '';
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const midX = (p0.x + p1.x) * 0.5;
    d += ` C ${midX.toFixed(1)} ${p0.y.toFixed(1)}, ${midX.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

/**
 * Video 00:17 — Tactile click-and-drag circular dial simulator with layoutId tab pill,
 * spring handle dot, rolling KPI numbers, and real-time morphing 30-day SVG chart.
 */
export function DialSimulatorSection({ paused = false, reducedMotion = false }) {
  const [tabId, setTabId] = useState('harga');
  const [val, setVal] = useState(12);
  const simSectionRef = useRef(null);
  const dialRef = useRef(null);
  const draggingRef = useRef(false);
  const disableFX = paused || reducedMotion;

  const { scrollYProgress: simProgress } = useScroll({
    target: simSectionRef,
    offset: ['start 0.90', 'start 0.24'],
  });
  const simSmooth = useSpring(simProgress, { stiffness: 90, damping: 22, mass: 0.8 });

  const headerY = useTransform(simSmooth, [0, 0.48], [26, 0]);
  const headerOpacity = useTransform(simSmooth, [0, 0.44], [0.12, 1]);

  const dialY = useTransform(simSmooth, [0.1, 0.68], [30, 0]);
  const dialScale = useTransform(simSmooth, [0.1, 0.68], [0.93, 1]);
  const dialOpacity = useTransform(simSmooth, [0.1, 0.6], [0.15, 1]);

  const kpi0Y = useTransform(simSmooth, [0.18, 0.64], [24, 0]);
  const kpi0Opacity = useTransform(simSmooth, [0.18, 0.58], [0.12, 1]);
  const kpi1Y = useTransform(simSmooth, [0.28, 0.74], [24, 0]);
  const kpi1Opacity = useTransform(simSmooth, [0.28, 0.68], [0.12, 1]);
  const kpi2Y = useTransform(simSmooth, [0.38, 0.84], [24, 0]);
  const kpi2Opacity = useTransform(simSmooth, [0.38, 0.78], [0.12, 1]);

  const chartBoxY = useTransform(simSmooth, [0.3, 0.88], [26, 0]);
  const chartBoxOpacity = useTransform(simSmooth, [0.3, 0.78], [0.16, 1]);
  const curvePathLength = useTransform(simSmooth, [0.3, 0.92], [0.06, 1]);
  const curveAreaOpacity = useTransform(simSmooth, [0.34, 0.94], [0, 1]);

  const tab = DIAL_TABS.find((t) => t.id === tabId) || DIAL_TABS[0];
  const pctNorm = (val - tab.min) / Math.max(1, tab.max - tab.min);
  const smoothHandleAngle = useSpring(-135 + pctNorm * 270, {
    stiffness: 300,
    damping: 26,
  });

  const handleTab = (id) => {
    const next = DIAL_TABS.find((t) => t.id === id) || DIAL_TABS[0];
    setTabId(next.id);
    setVal(next.defaultVal);
  };

  const updateValFromPointer = (clientX, clientY) => {
    if (!dialRef.current) return;
    const rect = dialRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
    if (deg > 165 || deg < -165) return;
    const clamped = Math.max(-135, Math.min(135, deg));
    const norm = (clamped + 135) / 270;
    const nextVal = Math.round(tab.min + norm * (tab.max - tab.min));
    setVal(nextVal);
  };

  const onDialPointerDown = (e) => {
    if (e.target.closest?.('button')) return;
    draggingRef.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    updateValFromPointer(e.clientX, e.clientY);
  };

  const onDialPointerMove = (e) => {
    if (!draggingRef.current) return;
    updateValFromPointer(e.clientX, e.clientY);
  };

  const onDialPointerUp = () => {
    draggingRef.current = false;
  };

  const sim = useMemo(() => {
    const basePrice = 18000;
    const baseHpp = 12200;
    const baseOrders = 2600;
    const feeRate = 0.06;

    let price = basePrice;
    let hpp = baseHpp;
    let orders = baseOrders;

    if (tabId === 'harga') {
      price = Math.round((basePrice * (1 + val / 100)) / 500) * 500;
      orders = Math.round(baseOrders * (1 - val * 0.008));
    } else if (tabId === 'hpp') {
      hpp = Math.round((baseHpp * (1 + val / 100)) / 100) * 100;
    } else {
      price = Math.round((basePrice * (1 + val / 100)) / 500) * 500;
      orders = Math.round(baseOrders * (1 + Math.abs(val) * 0.018));
    }

    const baseRev = basePrice * baseOrders;
    const baseMargin = basePrice - baseHpp - basePrice * feeRate;
    const baseCash = baseMargin * baseOrders;

    const rev = price * orders;
    const marginUnit = price - hpp - price * feeRate;
    const marginPct = (marginUnit / Math.max(1, price)) * 100;
    const cash = marginUnit * orders;

    const revDeltaPct = ((rev - baseRev) / baseRev) * 100;
    const cashDelta = cash - baseCash;
    const volDeltaPct = ((orders - baseOrders) / baseOrders) * 100;

    let advice = 'Skenario seimbang dan aman di atas batas untung minimal toko (15%).';
    if (marginPct < 15) {
      advice = 'Margin bersih turun di bawah 15%. Pertimbangkan naikkan harga jual atau nego supplier.';
    } else if (tabId === 'harga' && val > 18) {
      advice = 'Kenaikan harga cukup agresif. Pantau volume pesanan pelanggan minggu pertama.';
    } else if (tabId === 'diskon' && val <= -15) {
      advice = 'Efektif mempercepat stok lambat agar tidak basi, pastikan tetap di atas modal dasar.';
    }

    const ptsBase = [];
    const ptsScen = [];
    for (let i = 0; i < 12; i += 1) {
      const x = (i / 11) * 560;
      const wave = SIM_WAVE_OFFSETS[i];
      const baseY = Math.max(18, Math.min(134, 118 - i * 4.4 + wave));
      const ratio = Math.max(0.45, Math.min(1.55, cash / Math.max(1, baseCash)));
      const scenY = Math.max(12, Math.min(136, 118 - i * 4.4 * ratio + wave * 1.12));
      ptsBase.push({ x, y: baseY });
      ptsScen.push({ x, y: scenY });
    }
    const baseCurve = buildSmoothCurvePath(ptsBase);
    const scenCurve = buildSmoothCurvePath(ptsScen);
    const scenArea = `${scenCurve} L 560 144 L 0 144 Z`;

    return {
      price,
      basePrice,
      revDeltaPct,
      marginPct,
      cashDelta,
      volDeltaPct,
      advice,
      baseCurve,
      scenCurve,
      scenArea,
    };
  }, [tabId, val]);

  const ticks = Array.from({ length: 32 }, (_, i) => i);

  return (
    <section
      ref={simSectionRef}
      id="simulasi"
      className="relative bg-white text-[#12151C] py-24 sm:py-32 px-5 sm:px-8 border-t border-[#E6E8EC]"
    >
      <div className="max-w-6xl mx-auto">
        <motion.div
          style={
            disableFX
              ? undefined
              : {
                  y: headerY,
                  opacity: headerOpacity,
                  willChange: 'transform, opacity',
                }
          }
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end mb-12"
        >
          <div className="lg:col-span-7">
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#525866]">
              ■ Simulasi
            </span>
            <h2 className="mt-3 text-3xl sm:text-5xl font-bold tracking-[-0.03em] leading-[1.08] text-[#12151C]">
              Ubah satu hal. Lihat semuanya bergerak.
            </h2>
          </div>
          <p className="lg:col-span-5 text-sm text-[#525866] leading-relaxed lg:text-right">
            Putar langsung dial melingkar atau geser kontrol. Harga menu, lonjakan HPP, dan promo stok dihitung ulang seketika.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <motion.div
            style={
              disableFX
                ? undefined
                : {
                    y: dialY,
                    scale: dialScale,
                    opacity: dialOpacity,
                    willChange: 'transform, opacity',
                  }
            }
            className="lg:col-span-4 flex flex-col items-center gap-5"
          >
            <div className="inline-flex items-center p-1 rounded-full bg-[#ECEFF3] border border-[#DCE1E8] relative">
              {DIAL_TABS.map((item) => {
                const active = item.id === tabId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleTab(item.id)}
                    className={`relative z-10 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      active ? 'text-white' : 'text-[#525866] hover:text-[#12151C]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="dial-tab-pill"
                        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                        className="absolute inset-0 rounded-full bg-[#12151C] shadow-sm -z-10"
                      />
                    )}
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div
              ref={dialRef}
              onPointerDown={onDialPointerDown}
              onPointerMove={onDialPointerMove}
              onPointerUp={onDialPointerUp}
              onPointerCancel={onDialPointerUp}
              className="relative w-64 h-64 flex items-center justify-center touch-none select-none cursor-grab active:cursor-grabbing"
            >
              <svg viewBox="0 0 240 240" className="w-full h-full pointer-events-none" aria-hidden="true">
                {ticks.map((i) => {
                  const angleDeg = -225 + (i / (ticks.length - 1)) * 270;
                  const rad = (angleDeg * Math.PI) / 180;
                  const isActive = i / (ticks.length - 1) <= pctNorm;
                  const x1 = 120 + Math.cos(rad) * 102;
                  const y1 = 120 + Math.sin(rad) * 102;
                  const x2 = 120 + Math.cos(rad) * (isActive ? 115 : 110);
                  const y2 = 120 + Math.sin(rad) * (isActive ? 115 : 110);
                  return (
                    <line
                      key={i}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={isActive ? '#12151C' : '#CBD5E1'}
                      strokeWidth={isActive ? 2.6 : 1.5}
                      strokeLinecap="round"
                    />
                  );
                })}
              </svg>

              <motion.div
                aria-hidden="true"
                style={{ rotate: smoothHandleAngle }}
                className="pointer-events-none absolute inset-0 flex items-start justify-center pt-[16px]"
              >
                <span className="w-3.5 h-3.5 rounded-full bg-[#12151C] border-2 border-white shadow-md" />
              </motion.div>

              <button
                type="button"
                onClick={() => setVal(tab.defaultVal)}
                title="Reset nilai"
                aria-label="Reset nilai simulasi"
                className="absolute top-3 right-3 z-20 w-8 h-8 rounded-full bg-[#ECEFF3] hover:bg-[#DCE1E8] text-[#12151C] flex items-center justify-center border border-[#D4D9E1] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              </button>

              <div className="pointer-events-none absolute w-44 h-44 rounded-full bg-gradient-to-b from-[#1E2430] to-[#0F1218] text-white shadow-[0_20px_44px_-14px_rgba(15,18,24,0.55)] border border-white/12 flex flex-col items-center justify-center text-center px-3">
                <span className="text-[10.5px] font-medium text-white/60">{tab.dialLabel}</span>
                <RollingNumber
                  value={val}
                  signed
                  suffix="%"
                  duration={0.35}
                  paused={paused}
                  reducedMotion={reducedMotion}
                  className="text-4xl font-bold tracking-tight leading-none mt-1.5"
                />
                <span className="text-[11px] text-white/55 tabular-nums mt-2">
                  Rp {sim.basePrice.toLocaleString('id-ID')} → Rp {sim.price.toLocaleString('id-ID')}
                </span>
              </div>
            </div>

            <div className="w-full max-w-[260px] flex flex-col gap-2">
              <div className="flex items-center justify-between text-[11px] text-[#525866]">
                <span>{tab.min}%</span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#12151C] text-white font-semibold text-[10px]">
                  Putar dial / geser
                </span>
                <span>{tab.max > 0 ? `+${tab.max}%` : `${tab.max}%`}</span>
              </div>
              <input
                type="range"
                min={tab.min}
                max={tab.max}
                step={1}
                value={val}
                onChange={(e) => setVal(Number(e.target.value))}
                aria-label={tab.dialLabel}
                className="w-full accent-[#12151C] cursor-pointer"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-[#F3F4F6] border border-[#E2E6EC] text-xs font-medium text-[#12151C] tabular-nums">
                Volume {sim.volDeltaPct >= 0 ? `+${sim.volDeltaPct.toFixed(1)}%` : `${sim.volDeltaPct.toFixed(1)}%`}
              </span>
              <span className="px-3 py-1 rounded-full bg-[#F3F4F6] border border-[#E2E6EC] text-xs font-medium text-[#12151C] tabular-nums">
                Margin {sim.marginPct.toFixed(1)}%
              </span>
            </div>
          </motion.div>

          <div className="lg:col-span-8 flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <motion.div
                style={disableFX ? undefined : { y: kpi0Y, opacity: kpi0Opacity, willChange: 'transform, opacity' }}
              >
                <SpotlightTiltCard
                  dark
                  tiltMax={4}
                  paused={paused}
                  reducedMotion={reducedMotion}
                  className="h-full rounded-[20px] bg-[#12151C] text-white shadow-lg"
                >
                  <div className="p-5">
                    <span className="text-[10.5px] font-semibold uppercase tracking-wider text-white/60">
                      Omzet Bulanan
                    </span>
                    <div className="mt-2">
                      <RollingNumber
                        value={sim.revDeltaPct}
                        signed
                        decimals={1}
                        suffix="%"
                        duration={0.4}
                        paused={paused}
                        reducedMotion={reducedMotion}
                        className="text-2xl sm:text-3xl font-bold tracking-tight"
                      />
                    </div>
                    <span className="text-[11px] text-white/55 mt-1 block">Estimasi relatif baseline</span>
                  </div>
                </SpotlightTiltCard>
              </motion.div>

              <motion.div
                style={disableFX ? undefined : { y: kpi1Y, opacity: kpi1Opacity, willChange: 'transform, opacity' }}
              >
                <SpotlightTiltCard
                  dark={false}
                  tiltMax={4}
                  paused={paused}
                  reducedMotion={reducedMotion}
                  className="h-full rounded-[20px] bg-[#F7F8FA] border border-[#E2E6EC]"
                >
                  <div className="p-5">
                    <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#525866]">
                      Margin Bersih
                    </span>
                    <div className="mt-2">
                      <RollingNumber
                        value={sim.marginPct}
                        decimals={1}
                        suffix="%"
                        duration={0.4}
                        paused={paused}
                        reducedMotion={reducedMotion}
                        className="text-2xl sm:text-3xl font-bold tracking-tight text-[#12151C]"
                      />
                    </div>
                    <span className="text-[11px] text-[#525866] mt-1 block">Setelah potong admin 6%</span>
                  </div>
                </SpotlightTiltCard>
              </motion.div>

              <motion.div
                style={disableFX ? undefined : { y: kpi2Y, opacity: kpi2Opacity, willChange: 'transform, opacity' }}
              >
                <SpotlightTiltCard
                  dark={false}
                  tiltMax={4}
                  paused={paused}
                  reducedMotion={reducedMotion}
                  className="h-full rounded-[20px] bg-[#F7F8FA] border border-[#E2E6EC]"
                >
                  <div className="p-5">
                    <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#525866]">
                      Estimasi Kas 30 Hari
                    </span>
                    <div className="mt-2">
                      <RollingNumber
                        value={Math.round(sim.cashDelta / 1000)}
                        signed
                        prefix="Rp "
                        suffix=" Rb"
                        formatThousands
                        duration={0.4}
                        paused={paused}
                        reducedMotion={reducedMotion}
                        className="text-2xl sm:text-3xl font-bold tracking-tight text-[#12151C]"
                      />
                    </div>
                    <span className="text-[11px] text-[#525866] mt-1 block">Selisih dari kondisi awal</span>
                  </div>
                </SpotlightTiltCard>
              </motion.div>
            </div>

            <motion.div
              style={
                disableFX
                  ? undefined
                  : {
                      y: chartBoxY,
                      opacity: chartBoxOpacity,
                      willChange: 'transform, opacity',
                    }
              }
              className="rounded-[20px] bg-[#F7F8FA] border border-[#E2E6EC] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="text-xs font-semibold text-[#12151C]">
                  Proyeksi Arus Kas — 30 Hari
                </span>
                <div className="flex items-center gap-4 text-[11px] text-[#525866]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-4 border-t border-dashed border-[#94A3B8]" />
                    Baseline
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-4 border-t-2 border-[#12151C]" />
                    Skenario
                  </span>
                </div>
              </div>

              <svg viewBox="0 0 560 144" className="w-full h-36" fill="none" aria-hidden="true">
                <defs>
                  <linearGradient id="babariForecastFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="rgba(18,21,28,0.22)" />
                    <stop offset="100%" stopColor="rgba(18,21,28,0.0)" />
                  </linearGradient>
                </defs>
                <motion.path
                  d={sim.scenArea}
                  fill="url(#babariForecastFill)"
                  style={disableFX ? undefined : { opacity: curveAreaOpacity }}
                />
                <path
                  d={sim.baseCurve}
                  stroke="#94A3B8"
                  strokeWidth="1.6"
                  strokeDasharray="5 5"
                  fill="none"
                />
                <motion.path
                  d={sim.scenCurve}
                  stroke="#12151C"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  fill="none"
                  style={disableFX ? undefined : { pathLength: curvePathLength }}
                />
              </svg>
            </motion.div>

            <div className="rounded-[14px] bg-[#F3F4F6] border border-[#E2E6EC] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#1F242E] font-medium">{sim.advice}</span>
              <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#DCE1E8] text-[11px] font-semibold text-[#12151C] shrink-0">
                Kalkulasi Python
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
