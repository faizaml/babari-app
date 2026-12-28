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

// Deterministic pseudo-random helper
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

// 150 subtle silver/white stars with depth parallax & cursor repulsion
const STARS = Array.from({ length: 150 }, () => ({
  x: rand(),
  y: rand(),
  depth: 0.35 + rand() * 0.9,
  r: 0.55 + rand() * 1.45,
  phase: rand() * Math.PI * 2,
  speed: 1.0 + rand() * 2.2,
}));

// Precompute 4 concentric 3D metallic gimbal rings (4 × 60 = 240 quads)
const GIMBAL_SEGMENTS = 60;
const GIMBAL_RINGS = [
  { rFrac: 0.18, halfWFrac: 0.024, sx: 0.42, sy: 0.65, sz: 0.18, baseX: 0.55, baseY: 0.3, baseZ: 0.15 },
  { rFrac: 0.255, halfWFrac: 0.03, sx: -0.34, sy: 0.48, sz: -0.22, baseX: 0.85, baseY: -0.45, baseZ: 0.4 },
  { rFrac: 0.33, halfWFrac: 0.036, sx: 0.26, sy: -0.38, sz: 0.15, baseX: 0.4, baseY: 0.62, baseZ: -0.35 },
  { rFrac: 0.41, halfWFrac: 0.042, sx: -0.18, sy: 0.28, sz: -0.14, baseX: 0.68, baseY: -0.25, baseZ: 0.25 },
];

// Unit circle lookup for crisp gimbal ring geometry
const CIRCLE_COS = [];
const CIRCLE_SIN = [];
for (let i = 0; i <= GIMBAL_SEGMENTS; i += 1) {
  const theta = (i / GIMBAL_SEGMENTS) * Math.PI * 2;
  CIRCLE_COS.push(Math.cos(theta));
  CIRCLE_SIN.push(Math.sin(theta));
}

// Precompute 3D circle points for Scene 3 horizon gyroscope rings
const GYRO_SEGMENTS = 56;
const GYRO_POINTS = Array.from({ length: GYRO_SEGMENTS }, (_, i) => {
  const a = (i / GYRO_SEGMENTS) * Math.PI * 2;
  return [Math.cos(a), Math.sin(a)];
});

// Rotate vector by Euler XYZ (local ring frame -> world camera frame)
function rotateEuler(x, y, z, cx, sx, cy, sy, cz, sz) {
  // Rotate Z
  const x1 = x * cz - y * sz;
  const y1 = x * sz + y * cz;
  const z1 = z;
  // Rotate X
  const y2 = y1 * cx - z1 * sx;
  const z2 = y1 * sx + z1 * cx;
  const x2 = x1;
  // Rotate Y
  return [
    x2 * cy + z2 * sy,
    y2,
    -x2 * sy + z2 * cy,
  ];
}

/**
 * Full-viewport 60fps HTML5 <canvas> 3D environment for /welcome, combining:
 *   Scene 1 (0.00 - 0.36): Glowing Monochrome Planetary Eclipse Horizon & Liquid Silver Plasma Arc
 *   Scene 2 (0.20 - 0.74): 4 Concentric 3D Volumetric Metallic Gimbal Rings + Pearl-Silver Core Sphere
 *   Scene 3 (0.64 - 1.00): Luminous Silver Horizon Dome & Tilted 3D Gyroscope Rings
 * Plus interactive cursor-repelling starfield, silky comet trail, and expanding click ripples.
 */
export default function Landing3DStage({
  scrollProgressRef,
  paused = false,
  reducedMotion = false,
}) {
  const canvasRef = useRef(null);
  const pointerRef = useRef({
    tx: 0,
    ty: 0,
    x: 0,
    y: 0,
    screenX: typeof window !== 'undefined' ? window.innerWidth * 0.5 : 500,
    screenY: typeof window !== 'undefined' ? window.innerHeight * 0.45 : 350,
    sx: typeof window !== 'undefined' ? window.innerWidth * 0.5 : 500,
    sy: typeof window !== 'undefined' ? window.innerHeight * 0.45 : 350,
    active: false,
  });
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
      const ptr = pointerRef.current;
      ptr.screenX = e.clientX;
      ptr.screenY = e.clientY;
      ptr.tx = (e.clientX / Math.max(1, width)) * 2 - 1;
      ptr.ty = (e.clientY / Math.max(1, height)) * 2 - 1;
      ptr.active = true;
    };

    const onPointerLeave = () => {
      const ptr = pointerRef.current;
      ptr.tx = 0;
      ptr.ty = 0;
      ptr.active = false;
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onLeaveSafe(onPointerLeave));

    const drawQuad = (quad) => {
      const { p0, p1, p2, p3, fill, stroke } = quad;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 0.65;
      ctx.stroke();
    };

    const drawGyroRing = (cx, cy, radius, rotX, rotY, rotZ, strokeColor, lineWidth = 1.2) => {
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosZ = Math.cos(rotZ);
      const sinZ = Math.sin(rotZ);
      const fov = radius * 3.8;

      ctx.beginPath();
      for (let i = 0; i <= GYRO_SEGMENTS; i += 1) {
        const [ux, uz] = GYRO_POINTS[i % GYRO_SEGMENTS];
        const [wx, wy, wz] = rotateEuler(ux * radius, 0, uz * radius, cosX, sinX, cosY, sinY, cosZ, sinZ);
        const s = fov / (fov + wz);
        const sx = cx + wx * s;
        const sy = cy + wy * s;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    };

    const drawFrame = (now) => {
      const dt = Math.min(0.05, (now - lastNow) * 0.001);
      lastNow = now;

      if (!pausedRef.current && !reducedMotion) {
        animTime += dt;
      }

      const rawScroll = clamp01(scrollProgressRef?.current ?? 0);
      smoothScroll = reducedMotion ? rawScroll : lerp(smoothScroll, rawScroll, 0.09);

      const ptr = pointerRef.current;
      ptr.x = lerp(ptr.x, pausedRef.current || reducedMotion ? 0 : ptr.tx, 0.07);
      ptr.y = lerp(ptr.y, pausedRef.current || reducedMotion ? 0 : ptr.ty, 0.07);
      ptr.sx = lerp(ptr.sx, ptr.screenX, 0.16);
      ptr.sy = lerp(ptr.sy, ptr.screenY, 0.16);

      const minDim = Math.min(width, height);

      // Blend weights across the 3 dramatic monochrome 3D scenes
      const eclipseWeight = 1 - smoothstep(0.22, 0.38, smoothScroll);
      const gimbalWeight =
        smoothstep(0.18, 0.32, smoothScroll) * (1 - smoothstep(0.64, 0.78, smoothScroll));
      const horizonWeight = smoothstep(0.62, 0.78, smoothScroll);

      // 0. Unified Deep Obsidian-Silver Space Backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, '#07090D');
      bg.addColorStop(0.52, '#0F131B');
      bg.addColorStop(1, '#141923');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // 1. Subtle interactive starfield (repels & brightens within 140px of cursor)
      for (const st of STARS) {
        let sx = ((st.x * width + ptr.x * 22 * st.depth) % width + width) % width;
        let sy = ((st.y * height + ptr.y * 18 * st.depth - smoothScroll * 90 * st.depth) % height + height) % height;

        const dx = sx - ptr.sx;
        const dy = sy - ptr.sy;
        const dist = Math.hypot(dx, dy);
        let boost = 0;
        if (dist < 140 && dist > 0.5) {
          const f = 1 - dist / 140;
          sx += (dx / dist) * f * 24;
          sy += (dy / dist) * f * 24;
          boost = f * 0.55;
        }

        const twinkle = 0.58 + 0.42 * Math.sin(animTime * st.speed + st.phase);
        const alpha = Math.min(0.95, (0.22 + st.depth * 0.38) * twinkle + boost);
        ctx.fillStyle = `rgba(241, 245, 249, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, st.r + boost * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. SCENE 1: Planetary Eclipse Horizon & Liquid Silver Plasma Arc (Reference Image 1)
      if (eclipseWeight > 0.01) {
        ctx.save();
        ctx.globalAlpha = eclipseWeight;

        const R = Math.max(width * 0.44, minDim * 0.68);
        const ex = width * 0.5 + ptr.x * 30;
        const ey = -R * 0.32 + ptr.y * 20 - smoothScroll * 160;

        // Ambient silver-slate nebula wash filling the upper sky
        const skyNebula = ctx.createRadialGradient(
          width * 0.5 + ptr.x * 45,
          height * 0.25 + ptr.y * 28,
          minDim * 0.08,
          width * 0.5,
          height * 0.32,
          Math.max(width, height) * 0.72
        );
        skyNebula.addColorStop(0, 'rgba(203, 213, 225, 0.20)');
        skyNebula.addColorStop(0.5, 'rgba(100, 116, 139, 0.09)');
        skyNebula.addColorStop(1, 'rgba(7, 9, 13, 0)');
        ctx.fillStyle = skyNebula;
        ctx.fillRect(0, 0, width, height);

        // Outer volumetric silver-white atmospheric corona
        const corona = ctx.createRadialGradient(ex, ey, R * 0.88, ex, ey, R * 1.34);
        corona.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
        corona.addColorStop(0.18, 'rgba(203, 213, 225, 0.34)');
        corona.addColorStop(0.48, 'rgba(100, 116, 139, 0.14)');
        corona.addColorStop(1, 'rgba(7, 9, 13, 0)');
        ctx.fillStyle = corona;
        ctx.beginPath();
        ctx.arc(ex, ey, R * 1.34, 0, Math.PI * 2);
        ctx.fill();

        // 5 layered animated liquid plasma / nebula wisps hugging the eclipse rim
        const arcLayers = [
          { freq: 9, amp: 14, speed: 0.9, w: 4.5, alpha: 0.22, offset: 0.0 },
          { freq: 13, amp: 10, speed: -1.15, w: 3.2, alpha: 0.28, offset: 1.4 },
          { freq: 19, amp: 7, speed: 1.45, w: 2.2, alpha: 0.34, offset: 2.9 },
          { freq: 7, amp: 18, speed: 0.65, w: 5.0, alpha: 0.16, offset: 4.1 },
          { freq: 25, amp: 5, speed: -1.8, w: 1.5, alpha: 0.42, offset: 5.2 },
        ];
        const startAng = Math.PI * 0.12;
        const endAng = Math.PI * 0.88;
        const arcSteps = 96;

        for (const layer of arcLayers) {
          ctx.beginPath();
          for (let i = 0; i <= arcSteps; i += 1) {
            const u = i / arcSteps;
            const theta = lerp(startAng, endAng, u);
            const fade = Math.sin(u * Math.PI);
            const wave =
              Math.sin(theta * layer.freq + animTime * layer.speed + layer.offset) * layer.amp +
              Math.cos(theta * (layer.freq * 0.6) - animTime * layer.speed * 0.7) * (layer.amp * 0.45);
            const baseR = R + wave * fade;
            let px = ex + Math.cos(theta) * baseR;
            let py = ey + Math.sin(theta) * baseR;
            const dist = Math.hypot(px - ptr.sx, py - ptr.sy);
            if (dist < 180) {
              const boost = (1 - dist / 180) * 16;
              px += Math.cos(theta) * boost;
              py += Math.sin(theta) * boost;
            }
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          const rimGrad = ctx.createLinearGradient(ex - R * 0.9, ey + R * 0.4, ex + R * 0.9, ey + R * 0.4);
          rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
          rimGrad.addColorStop(0.28, `rgba(203, 213, 225, ${(layer.alpha * 0.85).toFixed(3)})`);
          rimGrad.addColorStop(0.5, `rgba(255, 255, 255, ${Math.min(0.85, layer.alpha * 1.4).toFixed(3)})`);
          rimGrad.addColorStop(0.72, `rgba(203, 213, 225, ${(layer.alpha * 0.85).toFixed(3)})`);
          rimGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.strokeStyle = rimGrad;
          ctx.lineWidth = layer.w;
          ctx.stroke();
        }

        // Inner dark obsidian planet body occluding the center
        const planet = ctx.createRadialGradient(ex, ey, R * 0.2, ex, ey, R);
        planet.addColorStop(0, '#07090D');
        planet.addColorStop(0.86, '#0C1018');
        planet.addColorStop(0.985, '#171D2A');
        planet.addColorStop(1, 'rgba(255, 255, 255, 0.78)');
        ctx.fillStyle = planet;
        ctx.beginPath();
        ctx.arc(ex, ey, R, 0, Math.PI * 2);
        ctx.fill();

        // Bright bottom-tangent silver horizon bloom right behind CTA & focal glass card
        const bloom = ctx.createRadialGradient(ex, ey + R, 6, ex, ey + R + 32, minDim * 0.56);
        bloom.addColorStop(0, 'rgba(255, 255, 255, 0.52)');
        bloom.addColorStop(0.32, 'rgba(226, 232, 240, 0.22)');
        bloom.addColorStop(1, 'rgba(11, 14, 20, 0)');
        ctx.fillStyle = bloom;
        ctx.fillRect(0, 0, width, height);

        // Lower rising planetary horizon dome framing bottom bento cards
        const lx = width * 0.5 - ptr.x * 22;
        const ly = height + R * 0.78 - ptr.y * 14;
        const lowerGlow = ctx.createRadialGradient(lx, ly, R * 0.86, lx, ly, R * 1.24);
        lowerGlow.addColorStop(0, 'rgba(226, 232, 240, 0.34)');
        lowerGlow.addColorStop(0.28, 'rgba(148, 163, 184, 0.16)');
        lowerGlow.addColorStop(1, 'rgba(7, 9, 13, 0)');
        ctx.fillStyle = lowerGlow;
        ctx.beginPath();
        ctx.arc(lx, ly, R * 1.24, 0, Math.PI * 2);
        ctx.fill();

        const lowerBody = ctx.createRadialGradient(lx, ly, R * 0.5, lx, ly, R * 0.94);
        lowerBody.addColorStop(0, '#07090D');
        lowerBody.addColorStop(0.95, '#111622');
        lowerBody.addColorStop(1, 'rgba(241, 245, 249, 0.32)');
        ctx.fillStyle = lowerBody;
        ctx.beginPath();
        ctx.arc(lx, ly, R * 0.94, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      // 3. SCENE 2: 3D Volumetric Metallic Concentric Gimbal Rings + Core Sphere (Reference Image 2)
      if (gimbalWeight > 0.01) {
        ctx.save();
        ctx.globalAlpha = gimbalWeight;

        const gx = width * 0.5 + ptr.x * 42;
        const gy = height * 0.52 + ptr.y * 28;
        const fov = minDim * 1.95;

        // Soft silver-slate radial backlight behind concentric sculpture
        const backLight = ctx.createRadialGradient(gx, gy, minDim * 0.04, gx, gy, minDim * 0.62);
        backLight.addColorStop(0, 'rgba(226, 232, 240, 0.24)');
        backLight.addColorStop(0.45, 'rgba(100, 116, 139, 0.11)');
        backLight.addColorStop(1, 'rgba(7, 9, 13, 0)');
        ctx.fillStyle = backLight;
        ctx.fillRect(0, 0, width, height);

        // Mouse-steered directional chrome light vector L (normalized)
        const lxRaw = 0.38 + ptr.x * 0.45;
        const lyRaw = -0.52 + ptr.y * 0.4;
        const lzRaw = -0.76;
        const lLen = Math.hypot(lxRaw, lyRaw, lzRaw) || 1;
        const Lx = lxRaw / lLen;
        const Ly = lyRaw / lLen;
        const Lz = lzRaw / lLen;

        // Half-vector H = normalize(L + V) with V = (0, 0, -1)
        const hxRaw = Lx;
        const hyRaw = Ly;
        const hzRaw = Lz - 1;
        const hLen = Math.hypot(hxRaw, hyRaw, hzRaw) || 1;
        const Hx = hxRaw / hLen;
        const Hy = hyRaw / hLen;
        const Hz = hzRaw / hLen;

        const backQuads = [];
        const frontQuads = [];

        for (let k = 0; k < GIMBAL_RINGS.length; k += 1) {
          const ring = GIMBAL_RINGS[k];
          const r = ring.rFrac * minDim;
          const halfW = ring.halfWFrac * minDim;

          const rx = ring.baseX + animTime * ring.sx + smoothScroll * 3.2 + ptr.y * 0.65;
          const ry = ring.baseY + animTime * ring.sy + smoothScroll * 2.4 + ptr.x * 0.75;
          const rz = ring.baseZ + animTime * ring.sz;

          const cosX = Math.cos(rx);
          const sinX = Math.sin(rx);
          const cosY = Math.cos(ry);
          const sinY = Math.sin(ry);
          const cosZ = Math.cos(rz);
          const sinZ = Math.sin(rz);

          for (let i = 0; i < GIMBAL_SEGMENTS; i += 1) {
            const c0 = CIRCLE_COS[i];
            const s0 = CIRCLE_SIN[i];
            const c1 = CIRCLE_COS[i + 1];
            const s1 = CIRCLE_SIN[i + 1];

            // 4 corners of ribbon quad (outer metallic cylinder strip)
            const w0 = rotateEuler(c0 * r, -halfW, s0 * r, cosX, sinX, cosY, sinY, cosZ, sinZ);
            const w1 = rotateEuler(c1 * r, -halfW, s1 * r, cosX, sinX, cosY, sinY, cosZ, sinZ);
            const w2 = rotateEuler(c1 * r, halfW, s1 * r, cosX, sinX, cosY, sinY, cosZ, sinZ);
            const w3 = rotateEuler(c0 * r, halfW, s0 * r, cosX, sinX, cosY, sinY, cosZ, sinZ);

            // Outward normal at segment midpoint
            const cm = (c0 + c1) * 0.5;
            const sm = (s0 + s1) * 0.5;
            let [nx, ny, nz] = rotateEuler(cm, 0, sm, cosX, sinX, cosY, sinY, cosZ, sinZ);
            // Double-sided shading so inner faces of titanium ribbons catch light cleanly too
            if (nz > 0) {
              nx = -nx;
              ny = -ny;
              nz = -nz;
            }

            const diffuse = Math.max(0, nx * Lx + ny * Ly + nz * Lz);
            const ndoth = Math.max(0, nx * Hx + ny * Hy + nz * Hz);
            const spec = Math.pow(ndoth, 18);

            // Brushed titanium / chrome shading (obsidian-gunmetal -> silver -> specular white)
            const shadeR = Math.round(Math.min(252, 18 + diffuse * 138 + spec * 112));
            const shadeG = Math.round(Math.min(254, 22 + diffuse * 148 + spec * 112));
            const shadeB = Math.round(Math.min(255, 30 + diffuse * 162 + spec * 112));
            const edgeAlpha = 0.22 + spec * 0.55;

            const proj = (v) => {
              const s = fov / (fov + v[2]);
              return { x: gx + v[0] * s, y: gy + v[1] * s };
            };

            const avgZ = (w0[2] + w1[2] + w2[2] + w3[2]) * 0.25;
            const quad = {
              avgZ,
              p0: proj(w0),
              p1: proj(w1),
              p2: proj(w2),
              p3: proj(w3),
              fill: `rgb(${shadeR},${shadeG},${shadeB})`,
              stroke: `rgba(248,250,252,${edgeAlpha.toFixed(2)})`,
            };

            if (avgZ > 0) backQuads.push(quad);
            else frontQuads.push(quad);
          }
        }

        // True Painter's depth occlusion:
        // 1) Draw back half of rings (behind core sphere)
        backQuads.sort((a, b) => b.avgZ - a.avgZ);
        for (let i = 0; i < backQuads.length; i += 1) {
          drawQuad(backQuads[i]);
        }

        // 2) Draw Central 3D Pearl-Silver Metallic Core Sphere
        const pulse = 1 + Math.sin(animTime * 2.1) * 0.03;
        const coreR = minDim * 0.095 * pulse;

        const coreAura = ctx.createRadialGradient(gx, gy, coreR * 0.3, gx, gy, coreR * 2.6);
        coreAura.addColorStop(0, 'rgba(255, 255, 255, 0.58)');
        coreAura.addColorStop(0.4, 'rgba(203, 213, 225, 0.22)');
        coreAura.addColorStop(1, 'rgba(7, 9, 13, 0)');
        ctx.fillStyle = coreAura;
        ctx.beginPath();
        ctx.arc(gx, gy, coreR * 2.6, 0, Math.PI * 2);
        ctx.fill();

        const hotspotX = gx + ptr.x * coreR * 0.32 - coreR * 0.22;
        const hotspotY = gy + ptr.y * coreR * 0.32 - coreR * 0.26;
        const sphere = ctx.createRadialGradient(hotspotX, hotspotY, coreR * 0.05, gx, gy, coreR);
        sphere.addColorStop(0, '#FFFFFF');
        sphere.addColorStop(0.32, '#CBD5E1');
        sphere.addColorStop(0.72, '#334155');
        sphere.addColorStop(1, '#0B0E14');
        ctx.fillStyle = sphere;
        ctx.beginPath();
        ctx.arc(gx, gy, coreR, 0, Math.PI * 2);
        ctx.fill();

        // 3) Draw front half of rings (crossing smoothly in front of core sphere)
        frontQuads.sort((a, b) => b.avgZ - a.avgZ);
        for (let i = 0; i < frontQuads.length; i += 1) {
          drawQuad(frontQuads[i]);
        }

        ctx.restore();
      }

      // 4. SCENE 3: Luminous Silver Horizon Dome & Tilted 3D Gyroscope Rings (Metrics / Login)
      if (horizonWeight > 0.01) {
        ctx.save();
        ctx.globalAlpha = horizonWeight;

        const hr = Math.max(width * 0.52, minDim * 0.76);
        const hx = width * 0.58 + ptr.x * 26;
        const hy = height + hr * 0.62 - ptr.y * 16;

        const horizonGlow = ctx.createRadialGradient(hx, hy, hr * 0.82, hx, hy, hr * 1.24);
        horizonGlow.addColorStop(0, 'rgba(226, 232, 240, 0.26)');
        horizonGlow.addColorStop(0.35, 'rgba(148, 163, 184, 0.10)');
        horizonGlow.addColorStop(1, 'rgba(7, 9, 13, 0)');
        ctx.fillStyle = horizonGlow;
        ctx.beginPath();
        ctx.arc(hx, hy, hr * 1.24, 0, Math.PI * 2);
        ctx.fill();

        const rightAura = ctx.createRadialGradient(
          width * 0.84 - ptr.x * 32,
          height * 0.28 + ptr.y * 22,
          minDim * 0.04,
          width * 0.84,
          height * 0.28,
          minDim * 0.58
        );
        rightAura.addColorStop(0, 'rgba(203, 213, 225, 0.16)');
        rightAura.addColorStop(1, 'rgba(7, 9, 13, 0)');
        ctx.fillStyle = rightAura;
        ctx.fillRect(0, 0, width, height);

        const gCx = width * 0.24 + ptr.x * 24;
        const gCy = height * 0.5 + ptr.y * 18;
        const gr = minDim * 0.28;
        drawGyroRing(
          gCx,
          gCy,
          gr,
          0.95 + ptr.y * 0.35,
          animTime * 0.26 + ptr.x * 0.45,
          0.22,
          'rgba(226, 232, 240, 0.18)',
          1.25
        );
        drawGyroRing(
          gCx,
          gCy,
          gr * 0.82,
          1.22 - ptr.y * 0.32,
          -animTime * 0.22 - ptr.x * 0.38,
          -0.64,
          'rgba(148, 163, 184, 0.16)',
          1.0
        );
        drawGyroRing(
          gCx,
          gCy,
          gr * 0.62,
          0.62 + animTime * 0.18,
          animTime * 0.32 + ptr.x * 0.3,
          0.45,
          'rgba(255, 255, 255, 0.14)',
          0.9
        );

        ctx.restore();
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onLeaveSafe(onPointerLeave));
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

function onLeaveSafe(fn) {
  return fn;
}
