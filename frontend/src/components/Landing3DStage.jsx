import React, { useEffect, useRef } from 'react';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

// Precompute icosahedron geometry for the Hero / About orbital centerpiece
const PHI = (1 + Math.sqrt(5)) / 2;
const ICO_VERTS = [
  [-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0],
  [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
  [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1],
].map(([x, y, z]) => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
});

const ICO_EDGES = [];
for (let i = 0; i < ICO_VERTS.length; i += 1) {
  for (let j = i + 1; j < ICO_VERTS.length; j += 1) {
    const [x1, y1, z1] = ICO_VERTS[i];
    const [x2, y2, z2] = ICO_VERTS[j];
    if (Math.hypot(x1 - x2, y1 - y2, z1 - z2) < 1.15) ICO_EDGES.push([i, j]);
  }
}

// Deterministic pseudo-random helper for consistent star/tunnel placement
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

const rand = mulberry32(20261228);

// Ambient depth dust / stars for Obsidian & Horizon chapters
const PARTICLES = Array.from({ length: 140 }, () => ({
  x: (rand() - 0.5) * 2.4,
  y: (rand() - 0.5) * 2.2,
  z: rand() * 3.0 + 0.3,
  r: rand() * 1.9 + 0.6,
  twinkle: rand() * Math.PI * 2,
}));

// Floating architectural data blocks inside the infinite 3D tunnel (Lusion-inspired!)
// Monochrome silver/white dominant + restrained babari semantic glows (emerald / amber / coral)
const TUNNEL_PALETTE = [
  'rgba(241,245,249,',
  'rgba(203,213,225,',
  'rgba(148,163,184,',
  'rgba(226,232,240,',
  'rgba(16,185,129,', // emerald margin-safe accent
  'rgba(245,158,11,', // amber dead-stock accent
  'rgba(239,68,68,',  // coral price-spike accent
];

const TUNNEL_BLOCKS = Array.from({ length: 170 }, (_, idx) => {
  const wall = idx % 4; // 0: top, 1: right, 2: bottom, 3: left
  const spread = (rand() - 0.5) * 2.2;
  const dist = 0.88 + rand() * 0.62;
  let bx = 0;
  let by = 0;
  let w = 0.14 + rand() * 0.22;
  let h = 0.04 + rand() * 0.09;
  if (wall === 0) {
    bx = spread;
    by = -dist;
  } else if (wall === 1) {
    bx = dist * 1.25;
    by = spread * 0.72;
    const tmp = w;
    w = h * 0.85;
    h = tmp * 0.85;
  } else if (wall === 2) {
    bx = spread;
    by = dist;
  } else {
    bx = -dist * 1.25;
    by = spread * 0.72;
    const tmp = w;
    w = h * 0.85;
    h = tmp * 0.85;
  }
  const colorPick = rand();
  const color =
    colorPick < 0.72
      ? TUNNEL_PALETTE[Math.floor(rand() * 4)]
      : colorPick < 0.86
        ? TUNNEL_PALETTE[4]
        : colorPick < 0.94
          ? TUNNEL_PALETTE[5]
          : TUNNEL_PALETTE[6];

  return {
    x: bx,
    y: by,
    zOffset: rand(),
    w,
    h,
    color,
    bright: rand() > 0.62,
  };
});

// Subtle orbital diamond prisms for the dark hero orbit chapter
const ORBIT_SHARDS = Array.from({ length: 18 }, (_, i) => ({
  angle: (i / 18) * Math.PI * 2,
  radiusX: 0.44 + rand() * 0.44,
  radiusY: 0.26 + rand() * 0.34,
  speed: (rand() > 0.5 ? 1 : -1) * (0.14 + rand() * 0.18),
  size: 5 + rand() * 11,
  phase: rand() * Math.PI * 2,
}));

/**
 * Full-viewport, scroll-synchronized 3D canvas environment for the babari Landing Page.
 * Four seamless chapters inspired by Lusion.co, themed in babari's monochrome obsidian,
 * silver-gray, and crisp white palette:
 *   0.00 - 0.20 : Ethereal Silver Mist & rising lattice
 *   0.20 - 0.46 : Deep Obsidian Orbit & floating icosahedron centerpiece
 *   0.46 - 0.76 : Infinite 3D Data Tunnel rushing forward with scroll
 *   0.76 - 1.00 : Serene Silver-Obsidian Horizon & glass prism ring
 */
export default function Landing3DStage({
  scrollProgressRef,
  paused = false,
  reducedMotion = false,
}) {
  const canvasRef = useRef(null);
  const pointerRef = useRef({ tx: 0, ty: 0, x: 0, y: 0 });
  const pausedRef = useRef(paused);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let width = 1;
    let height = 1;
    let rafId = 0;
    let animTime = 0;
    let lastNow = performance.now();
    let smoothScroll = scrollProgressRef?.current ?? 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const onPointerMove = (e) => {
      pointerRef.current.tx = (e.clientX / Math.max(1, width)) * 2 - 1;
      pointerRef.current.ty = (e.clientY / Math.max(1, height)) * 2 - 1;
    };

    const onPointerLeave = () => {
      pointerRef.current.tx = 0;
      pointerRef.current.ty = 0;
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave);

    const drawFrame = (now) => {
      const dt = Math.min(0.05, (now - lastNow) * 0.001);
      lastNow = now;

      if (!pausedRef.current && !reducedMotion) {
        animTime += dt;
      }

      const rawScroll = clamp01(scrollProgressRef?.current ?? 0);
      smoothScroll = reducedMotion ? rawScroll : lerp(smoothScroll, rawScroll, 0.09);

      const ptr = pointerRef.current;
      ptr.x = lerp(ptr.x, pausedRef.current || reducedMotion ? 0 : ptr.tx, 0.06);
      ptr.y = lerp(ptr.y, pausedRef.current || reducedMotion ? 0 : ptr.ty, 0.06);

      // Chapter blend weights
      // Dark immersion ramps ON from 0.14 -> 0.28, stays dark through tunnel, softens to crisp silver-white at 0.80 -> 0.94
      const toDark = smoothstep(0.12, 0.28, smoothScroll);
      const outToLight = smoothstep(0.79, 0.94, smoothScroll);
      const darkness = toDark * (1 - outToLight);

      const mistWeight = 1 - smoothstep(0.10, 0.27, smoothScroll);
      const orbitWeight =
        smoothstep(0.14, 0.28, smoothScroll) * (1 - smoothstep(0.42, 0.56, smoothScroll));
      const tunnelWeight =
        smoothstep(0.40, 0.53, smoothScroll) * (1 - smoothstep(0.71, 0.83, smoothScroll));
      const horizonWeight = smoothstep(0.74, 0.88, smoothScroll);

      // 1. Interpolated Canvas Background (Crisp White/Silver ↔ Deep Obsidian Void)
      const bgR = Math.round(lerp(244, 11, darkness));
      const bgG = Math.round(lerp(246, 13, darkness));
      const bgB = Math.round(lerp(249, 19, darkness));
      ctx.fillStyle = `rgb(${bgR},${bgG},${bgB})`;
      ctx.fillRect(0, 0, width, height);

      const cx = width * 0.5 + ptr.x * 26;
      const cy = height * 0.5 + ptr.y * 18;
      const minDim = Math.min(width, height);

      // 2. CHAPTER 0: Ethereal Flowing Gray & White Liquid Gradient + Soft Waves
      if (mistWeight > 0.01) {
        ctx.save();
        ctx.globalAlpha = mistWeight;

        // Animated sweeping gray-white base wash
        const washAngle = animTime * 0.18 + ptr.x * 0.25;
        const baseWash = ctx.createLinearGradient(
          width * (0.5 - Math.cos(washAngle) * 0.55),
          height * (0.5 - Math.sin(washAngle) * 0.55),
          width * (0.5 + Math.cos(washAngle) * 0.55),
          height * (0.5 + Math.sin(washAngle) * 0.55)
        );
        baseWash.addColorStop(0, '#FFFFFF');
        baseWash.addColorStop(0.38, '#E7EBEF');
        baseWash.addColorStop(0.68, '#CFD5DE');
        baseWash.addColorStop(1, '#F8F9FB');
        ctx.fillStyle = baseWash;
        ctx.fillRect(0, 0, width, height);

        // Moving volumetric silver-gray fluid orb A
        const orbAx = width * (0.24 + Math.sin(animTime * 0.42) * 0.18) + ptr.x * 46;
        const orbAy = height * (0.28 + Math.cos(animTime * 0.34) * 0.16) + ptr.y * 30;
        const mistA = ctx.createRadialGradient(orbAx, orbAy, minDim * 0.03, orbAx, orbAy, minDim * 0.72);
        mistA.addColorStop(0, 'rgba(148, 163, 184, 0.56)');
        mistA.addColorStop(0.45, 'rgba(203, 213, 225, 0.38)');
        mistA.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = mistA;
        ctx.fillRect(0, 0, width, height);

        // Moving volumetric slate-silver orb B
        const orbBx = width * (0.76 + Math.cos(animTime * 0.36) * 0.16) - ptr.x * 42;
        const orbBy = height * (0.68 + Math.sin(animTime * 0.48) * 0.18) - ptr.y * 28;
        const mistB = ctx.createRadialGradient(orbBx, orbBy, minDim * 0.03, orbBx, orbBy, minDim * 0.76);
        mistB.addColorStop(0, 'rgba(100, 116, 139, 0.42)');
        mistB.addColorStop(0.5, 'rgba(184, 192, 204, 0.28)');
        mistB.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = mistB;
        ctx.fillRect(0, 0, width, height);

        // Luminous drifting pure-white highlight orb C
        const orbCx = width * (0.5 + Math.sin(animTime * 0.28 + 1.4) * 0.26);
        const orbCy = height * (0.48 + Math.cos(animTime * 0.32 + 0.9) * 0.2);
        const mistC = ctx.createRadialGradient(orbCx, orbCy, minDim * 0.02, orbCx, orbCy, minDim * 0.58);
        mistC.addColorStop(0, 'rgba(255, 255, 255, 0.88)');
        mistC.addColorStop(0.55, 'rgba(241, 245, 249, 0.42)');
        mistC.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = mistC;
        ctx.fillRect(0, 0, width, height);

        // Sweeping sculptural curves in background
        ctx.beginPath();
        ctx.moveTo(0, height * 0.72);
        ctx.bezierCurveTo(
          width * 0.28,
          height * (0.44 + Math.sin(animTime * 0.48) * 0.06) - ptr.y * 22,
          width * 0.62,
          height * (0.88 + Math.cos(animTime * 0.38) * 0.05),
          width,
          height * (0.54 + Math.sin(animTime * 0.35) * 0.04)
        );
        ctx.lineTo(width, height);
        ctx.lineTo(0, height);
        ctx.closePath();
        const waveGrad = ctx.createLinearGradient(0, height * 0.42, width, height);
        waveGrad.addColorStop(0, 'rgba(255, 255, 255, 0.74)');
        waveGrad.addColorStop(0.55, 'rgba(209, 213, 219, 0.48)');
        waveGrad.addColorStop(1, 'rgba(156, 163, 175, 0.36)');
        ctx.fillStyle = waveGrad;
        ctx.fill();

        // Subtle charcoal wireframe icosahedron rising softly behind Hero text
        const heroScale = minDim * (0.28 + smoothScroll * 0.45);
        const rotY = animTime * 0.22 + smoothScroll * 2.2 + ptr.x * 0.45;
        const rotX = 0.35 + ptr.y * 0.38;
        const cosY = Math.cos(rotY);
        const sinY = Math.sin(rotY);
        const cosX = Math.cos(rotX);
        const sinX = Math.sin(rotX);

        const heroVerts = ICO_VERTS.map(([vx, vy, vz]) => {
          const x1 = vx * cosY - vz * sinY;
          const z1 = vx * sinY + vz * cosY;
          const y2 = vy * cosX - z1 * sinX;
          const z2 = vy * sinX + z1 * cosX;
          const d = 3.2 / (3.2 + z2);
          return { x: cx + x1 * heroScale * d, y: cy + y2 * heroScale * d, d };
        });

        ctx.strokeStyle = 'rgba(31, 36, 46, 0.14)';
        ctx.lineWidth = 1.15;
        for (const [a, b] of ICO_EDGES) {
          ctx.beginPath();
          ctx.moveTo(heroVerts[a].x, heroVerts[a].y);
          ctx.lineTo(heroVerts[b].x, heroVerts[b].y);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(18, 21, 28, 0.28)';
        for (const p of heroVerts) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(1.5, p.d * 2.6), 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }

      // 3. CHAPTER 1: Deep Obsidian Orbit (Lusion Hero/About Centerpiece!)
      if (orbitWeight > 0.01) {
        ctx.save();
        ctx.globalAlpha = orbitWeight;

        // Ambient silver core halo
        const coreGlow = ctx.createRadialGradient(
          cx,
          cy,
          minDim * 0.04,
          cx,
          cy,
          minDim * 0.62
        );
        coreGlow.addColorStop(0, 'rgba(226, 232, 240, 0.24)');
        coreGlow.addColorStop(0.42, 'rgba(148, 163, 184, 0.09)');
        coreGlow.addColorStop(1, 'rgba(11, 13, 19, 0)');
        ctx.fillStyle = coreGlow;
        ctx.fillRect(0, 0, width, height);

        // Starfield depth dust
        for (const p of PARTICLES) {
          const z = ((p.z - animTime * 0.08) % 3.0 + 3.0) % 3.0 + 0.3;
          const sx = cx + ((p.x + ptr.x * 0.12) / z) * minDim * 0.85;
          const sy = cy + ((p.y + ptr.y * 0.1) / z) * minDim * 0.72;
          const a = Math.max(0.08, Math.min(0.65, (1 - z / 3.3) * 0.75));
          const tw = 0.75 + 0.25 * Math.sin(animTime * 2.1 + p.twinkle);
          ctx.fillStyle = `rgba(241, 245, 249, ${(a * tw).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, (p.r / z) * 1.15, 0, Math.PI * 2);
          ctx.fill();
        }

        // Orbiting diamond crystal shards around centerpiece
        for (const s of ORBIT_SHARDS) {
          const ang = s.angle + animTime * s.speed + smoothScroll * 2.5;
          const sx = cx + Math.cos(ang) * width * s.radiusX * 0.56 + ptr.x * 20;
          const sy = cy + Math.sin(ang) * height * s.radiusY * 0.78 + ptr.y * 14;
          const pulse = 0.7 + 0.3 * Math.sin(animTime * 1.6 + s.phase);
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(ang * 0.8);
          ctx.beginPath();
          ctx.moveTo(0, -s.size);
          ctx.lineTo(s.size * 0.72, 0);
          ctx.lineTo(0, s.size);
          ctx.lineTo(-s.size * 0.72, 0);
          ctx.closePath();
          const shardGrad = ctx.createLinearGradient(-s.size, -s.size, s.size, s.size);
          shardGrad.addColorStop(0, `rgba(255,255,255,${(0.55 * pulse).toFixed(2)})`);
          shardGrad.addColorStop(1, `rgba(100,116,139,${(0.16 * pulse).toFixed(2)})`);
          ctx.fillStyle = shardGrad;
          ctx.fill();
          ctx.strokeStyle = `rgba(248,250,252,${(0.32 * pulse).toFixed(2)})`;
          ctx.lineWidth = 0.8;
          ctx.stroke();
          ctx.restore();
        }

        // Central rotating double-layered wireframe orb + meridian rings
        const orbR = minDim * (0.24 + (smoothScroll - 0.14) * 0.32);
        const rotY = animTime * 0.32 + smoothScroll * 4.2 + ptr.x * 0.65;
        const rotX = 0.48 + Math.sin(animTime * 0.4) * 0.14 + ptr.y * 0.5;
        const cosY = Math.cos(rotY);
        const sinY = Math.sin(rotY);
        const cosX = Math.cos(rotX);
        const sinX = Math.sin(rotX);

        const verts = ICO_VERTS.map(([vx, vy, vz]) => {
          const x1 = vx * cosY - vz * sinY;
          const z1 = vx * sinY + vz * cosY;
          const y2 = vy * cosX - z1 * sinX;
          const z2 = vy * sinX + z1 * cosX;
          const d = 3.0 / (3.0 + z2);
          return { x: cx + x1 * orbR * d, y: cy + y2 * orbR * d, d };
        });

        // Two angled orbital gyroscope rings
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.22)';
        ctx.lineWidth = 1.2;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rotY * 0.25);
        ctx.scale(1, 0.34 + ptr.y * 0.08);
        ctx.beginPath();
        ctx.arc(0, 0, orbR * 1.38, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-rotY * 0.18 + 0.6);
        ctx.scale(0.38, 1);
        ctx.beginPath();
        ctx.arc(0, 0, orbR * 1.26, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
        ctx.stroke();
        ctx.restore();

        for (const [i, j] of ICO_EDGES) {
          const a = verts[i];
          const b = verts[j];
          const alpha = Math.max(0.12, Math.min(0.68, ((a.d + b.d) * 0.5 - 0.62) * 1.1));
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = `rgba(241, 245, 249, ${alpha.toFixed(3)})`;
          ctx.lineWidth = alpha > 0.4 ? 1.6 : 0.9;
          ctx.stroke();
        }
        for (const p of verts) {
          const r = Math.max(1.8, (p.d - 0.62) * 5.8);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Crosshair registration ticks like Lusion
        const tickColor = 'rgba(255, 255, 255, 0.35)';
        ctx.strokeStyle = tickColor;
        ctx.lineWidth = 1;
        const marks = [
          [width * 0.22, height * 0.28],
          [width * 0.78, height * 0.28],
          [width * 0.22, height * 0.72],
          [width * 0.78, height * 0.72],
        ];
        for (const [mx, my] of marks) {
          ctx.beginPath();
          ctx.moveTo(mx - 6, my);
          ctx.lineTo(mx + 6, my);
          ctx.moveTo(mx, my - 6);
          ctx.lineTo(mx, my + 6);
          ctx.stroke();
        }

        ctx.restore();
      }

      // 4. CHAPTER 2: Infinite 3D Architectural Data Tunnel (Signature Lusion Corridor!)
      if (tunnelWeight > 0.01) {
        ctx.save();
        ctx.globalAlpha = tunnelWeight;

        const tunnelCenterX = width * 0.5 + ptr.x * 58;
        const tunnelCenterY = height * 0.5 + ptr.y * 40;
        const travel = (smoothScroll * 6.5 + animTime * 0.22) % 1;

        // Subtle atmospheric chromatic/silver edge vignette
        const edgeGlow = ctx.createRadialGradient(
          tunnelCenterX,
          tunnelCenterY,
          minDim * 0.14,
          tunnelCenterX,
          tunnelCenterY,
          Math.max(width, height) * 0.72
        );
        edgeGlow.addColorStop(0, 'rgba(11, 13, 19, 0)');
        edgeGlow.addColorStop(0.68, 'rgba(148, 163, 184, 0.08)');
        edgeGlow.addColorStop(1, 'rgba(226, 232, 240, 0.18)');
        ctx.fillStyle = edgeGlow;
        ctx.fillRect(0, 0, width, height);

        // Receding corridor structural wireframe rings
        const ringCount = 12;
        for (let i = 0; i < ringCount; i += 1) {
          const z = ((i / ringCount - travel) % 1 + 1) % 1;
          const p = 0.09 / (z * 0.92 + 0.08);
          const rw = width * 0.56 * p;
          const rh = height * 0.42 * p;
          const a = Math.max(0.03, Math.min(0.32, (1 - z) * 0.34));
          ctx.strokeStyle = `rgba(226, 232, 240, ${a.toFixed(3)})`;
          ctx.lineWidth = Math.max(0.6, (1 - z) * 1.4);
          ctx.strokeRect(
            tunnelCenterX - rw,
            tunnelCenterY - rh,
            rw * 2,
            rh * 2
          );
        }

        // Corner perspective vanishing lines
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.14)';
        ctx.lineWidth = 1;
        const corners = [
          [0, 0],
          [width, 0],
          [width, height],
          [0, height],
        ];
        for (const [kx, ky] of corners) {
          ctx.beginPath();
          ctx.moveTo(kx, ky);
          ctx.lineTo(tunnelCenterX, tunnelCenterY);
          ctx.stroke();
        }

        // Glowing floating data blocks along tunnel walls rushing past camera
        for (const blk of TUNNEL_BLOCKS) {
          const z = ((blk.zOffset - travel) % 1 + 1) % 1;
          const depth = 0.14 / (z * 0.88 + 0.12);
          const sx = tunnelCenterX + blk.x * width * 0.34 * depth;
          const sy = tunnelCenterY + blk.y * height * 0.32 * depth;
          const sw = blk.w * width * 0.22 * depth;
          const sh = blk.h * height * 0.24 * depth;

          if (sx + sw < -80 || sx - sw > width + 80 || sy + sh < -80 || sy - sh > height + 80) {
            continue;
          }

          const alpha = Math.max(0.05, Math.min(blk.bright ? 0.88 : 0.42, (1 - z) * 0.92));
          ctx.fillStyle = `${blk.color}${alpha.toFixed(3)})`;
          ctx.fillRect(sx - sw * 0.5, sy - sh * 0.5, sw, sh);

          if (blk.bright && z < 0.52) {
            ctx.fillStyle = `${blk.color}${(alpha * 0.22).toFixed(3)})`;
            ctx.fillRect(sx - sw * 0.65, sy - sh * 0.8, sw * 1.3, sh * 1.6);
          }
        }

        // Soft glowing center beacon representing deterministic core
        const beacon = ctx.createRadialGradient(
          tunnelCenterX,
          tunnelCenterY,
          2,
          tunnelCenterX,
          tunnelCenterY,
          minDim * 0.22
        );
        beacon.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
        beacon.addColorStop(0.5, 'rgba(203, 213, 225, 0.06)');
        beacon.addColorStop(1, 'rgba(11, 13, 19, 0)');
        ctx.fillStyle = beacon;
        ctx.fillRect(0, 0, width, height);

        ctx.restore();
      }

      // 5. CHAPTER 3 & 4: Moving Gray-White Horizon Aurora & Rotating Prism Ring
      if (horizonWeight > 0.01) {
        ctx.save();
        ctx.globalAlpha = horizonWeight;

        // Animated sweeping liquid gray-white base
        const hAng = animTime * 0.22 + ptr.x * 0.2;
        const hBase = ctx.createLinearGradient(
          width * (0.5 - Math.cos(hAng) * 0.55),
          height * (0.5 - Math.sin(hAng) * 0.55),
          width * (0.5 + Math.cos(hAng) * 0.55),
          height * (0.5 + Math.sin(hAng) * 0.55)
        );
        hBase.addColorStop(0, '#FFFFFF');
        hBase.addColorStop(0.42, '#E5E8ED');
        hBase.addColorStop(0.75, '#D1D5DB');
        hBase.addColorStop(1, '#F5F7FA');
        ctx.fillStyle = hBase;
        ctx.fillRect(0, 0, width, height);

        const hOrb1x = width * (0.76 + Math.sin(animTime * 0.38) * 0.16) - ptr.x * 34;
        const hOrb1y = height * (0.24 + Math.cos(animTime * 0.31) * 0.14) + ptr.y * 22;
        const hGrad = ctx.createRadialGradient(hOrb1x, hOrb1y, minDim * 0.04, hOrb1x, hOrb1y, minDim * 0.85);
        hGrad.addColorStop(0, 'rgba(148, 163, 184, 0.55)');
        hGrad.addColorStop(0.5, 'rgba(209, 213, 219, 0.30)');
        hGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = hGrad;
        ctx.fillRect(0, 0, width, height);

        const hOrb2x = width * (0.22 + Math.cos(animTime * 0.34) * 0.16) + ptr.x * 28;
        const hOrb2y = height * (0.72 + Math.sin(animTime * 0.41) * 0.15) - ptr.y * 20;
        const hGrad2 = ctx.createRadialGradient(hOrb2x, hOrb2y, minDim * 0.04, hOrb2x, hOrb2y, minDim * 0.78);
        hGrad2.addColorStop(0, 'rgba(100, 116, 139, 0.38)');
        hGrad2.addColorStop(0.55, 'rgba(229, 231, 235, 0.25)');
        hGrad2.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = hGrad2;
        ctx.fillRect(0, 0, width, height);

        // Minimalist rotating silver meridian ring
        const r = minDim * 0.34;
        const rx = width * 0.26 + ptr.x * 16;
        const ry = height * 0.52 + ptr.y * 12;
        ctx.strokeStyle = 'rgba(31, 36, 46, 0.11)';
        ctx.lineWidth = 1.25;
        for (let i = 0; i < 3; i += 1) {
          const ph = animTime * 0.35 + (i * Math.PI) / 3;
          ctx.beginPath();
          ctx.ellipse(
            rx,
            ry,
            Math.max(12, Math.abs(Math.cos(ph)) * r),
            r,
            0.25 * (i - 1),
            0,
            Math.PI * 2
          );
          ctx.stroke();
        }

        ctx.restore();
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [scrollProgressRef, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
    />
  );
}
