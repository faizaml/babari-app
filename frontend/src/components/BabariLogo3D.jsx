import React, { useEffect, useRef, useState } from 'react';

/**
 * Interactive 3D extruded emblem built from the real babari mark PNG using layered
 * CSS preserve-3d depth slices, smooth pointer tilt, ambient floating oscillation,
 * specular sheen sweep, and an orbiting perspective halo ring.
 */
export default function BabariLogo3D({
  variant = 'light', // 'light' | 'dark'
  size = 116,
  paused = false,
  reducedMotion = false,
  className = '',
}) {
  const wrapperRef = useRef(null);
  const rotorRef = useRef(null);
  const sheenRef = useRef(null);
  const pointerRef = useRef({ tx: 0, ty: 0, x: 0, y: 0 });
  const [imgFailed, setImgFailed] = useState(false);

  const isDark = variant === 'dark';
  const markSrc = isDark ? '/babari-icon.png' : '/babari-mark.png';

  useEffect(() => {
    const onMove = (e) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      pointerRef.current.tx = Math.max(-1, Math.min(1, nx));
      pointerRef.current.ty = Math.max(-1, Math.min(1, ny));
    };
    const onLeave = () => {
      pointerRef.current.tx = 0;
      pointerRef.current.ty = 0;
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  useEffect(() => {
    const rotor = rotorRef.current;
    if (!rotor) return undefined;

    if (reducedMotion) {
      rotor.style.transform = 'rotateX(10deg) rotateY(-12deg) translateY(0px)';
      return undefined;
    }

    let rafId = 0;
    let elapsed = 0;
    let last = performance.now();

    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) * 0.001);
      last = now;
      if (!paused) elapsed += dt;

      const ptr = pointerRef.current;
      ptr.x += (ptr.tx - ptr.x) * 0.07;
      ptr.y += (ptr.ty - ptr.y) * 0.07;

      const floatY = paused ? 0 : Math.sin(elapsed * 1.4) * 7;
      const autoYaw = paused ? 0 : Math.sin(elapsed * 0.72) * 14;
      const autoPitch = paused ? 0 : Math.cos(elapsed * 0.56) * 6;

      const rotY = autoYaw + ptr.x * 26;
      const rotX = autoPitch - ptr.y * 22;

      rotor.style.transform = `translate3d(0, ${floatY.toFixed(2)}px, 0) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`;

      if (sheenRef.current) {
        const sheenPos = ((elapsed * 0.32) % 1.8) - 0.4;
        const offset = (sheenPos * 140 + ptr.x * 35).toFixed(1);
        sheenRef.current.style.transform = `translate3d(${offset}%, 0, 0) skewX(-22deg)`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [paused, reducedMotion]);

  // 7 depth slices create tangible machined 3D thickness without WebGL overhead
  const slices = [-18, -12, -6, 0, 6, 12, 18];

  return (
    <div
      ref={wrapperRef}
      style={{
        width: size * 1.55,
        height: size * 1.35,
        perspective: '900px',
      }}
      className={`relative flex items-center justify-center select-none pointer-events-none ${className}`}
      aria-hidden="true"
    >
      {/* Breathing ambient gray-white / silver halo directly behind 3D emblem */}
      <div
        className={`absolute rounded-full blur-2xl ${
          paused || reducedMotion ? '' : 'babari-halo-breathe'
        }`}
        style={{
          width: size * 1.25,
          height: size * 1.25,
          background: isDark
            ? 'radial-gradient(circle, rgba(255,255,255,0.28) 0%, rgba(148,163,184,0.14) 48%, transparent 72%)'
            : 'radial-gradient(circle, rgba(156,163,175,0.38) 0%, rgba(229,231,235,0.26) 46%, transparent 72%)',
        }}
      />

      {/* 3D tilting & floating stage */}
      <div
        ref={rotorRef}
        style={{
          width: size,
          height: size,
          transformStyle: 'preserve-3d',
          willChange: 'transform',
        }}
        className="relative flex items-center justify-center"
      >
        {/* Outer tilted gyroscopic orbital ring */}
        <div
          style={{
            width: size * 1.48,
            height: size * 1.48,
            transform: 'rotateX(70deg) rotateY(14deg)',
            borderColor: isDark ? 'rgba(241,245,249,0.28)' : 'rgba(31,36,46,0.18)',
          }}
          className={`absolute rounded-full border ${
            paused || reducedMotion ? '' : 'babari-ring-spin'
          }`}
        >
          <span
            style={{
              background: isDark ? '#FFFFFF' : '#12151C',
              boxShadow: isDark
                ? '0 0 12px rgba(255,255,255,0.85)'
                : '0 0 10px rgba(31,36,46,0.4)',
            }}
            className="absolute -top-1 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full"
          />
        </div>

        {/* Counter-tilted secondary silver ring */}
        <div
          style={{
            width: size * 1.28,
            height: size * 1.28,
            transform: 'rotateX(64deg) rotateY(-46deg)',
            borderColor: isDark ? 'rgba(203,213,225,0.18)' : 'rgba(107,114,128,0.16)',
          }}
          className={`absolute rounded-full border border-dashed ${
            paused || reducedMotion ? '' : 'babari-ring-spin-reverse'
          }`}
        />

        {/* Extruded 3D thickness layers */}
        {slices.map((z, i) => {
          const isFront = i === slices.length - 1;
          const depthRatio = i / (slices.length - 1);
          const layerOpacity = isFront
            ? 1
            : isDark
              ? 0.22 + depthRatio * 0.26
              : 0.16 + depthRatio * 0.22;
          const brightness = isFront
            ? 1
            : isDark
              ? 0.45 + depthRatio * 0.4
              : 0.65 + depthRatio * 0.3;

          return (
            <div
              key={z}
              style={{
                transform: `translateZ(${z}px)`,
                opacity: layerOpacity,
                filter: isFront
                  ? isDark
                    ? 'drop-shadow(0 18px 34px rgba(0,0,0,0.62))'
                    : 'drop-shadow(0 18px 28px rgba(18,21,28,0.22))'
                  : `brightness(${brightness.toFixed(2)}) blur(${isFront ? 0 : 0.3}px)`,
              }}
              className={`absolute inset-0 flex items-center justify-center rounded-[26%] overflow-hidden ${
                isFront && isDark
                  ? 'border border-white/25 bg-[#12161E]/80 shadow-2xl'
                  : isFront
                    ? 'border border-white/90 bg-gradient-to-br from-white via-[#F1F3F6] to-[#DDE1E7] shadow-xl'
                    : ''
              }`}
            >
              {!imgFailed ? (
                <img
                  src={markSrc}
                  alt=""
                  onError={() => setImgFailed(true)}
                  className={`w-[72%] h-[72%] object-contain ${
                    isDark ? 'rounded-[22%]' : ''
                  }`}
                  draggable={false}
                />
              ) : (
                <svg viewBox="0 0 40 40" className="w-[62%] h-[62%]" fill="none">
                  <path
                    d="M5 4H16.5C22.299 4 27 8.701 27 14.5C27 15.8 26.75 17 26.3 18.1C20.8 18.1 15.6 20.8 12.6 25.4C11.4 25.8 10.1 26 8.8 26H5V4Z"
                    fill={isDark ? '#FFFFFF' : '#1F242E'}
                  />
                  <path
                    d="M12.6 25.4C15.6 20.8 20.8 18.1 26.3 18.1C31.9 18.4 36.2 22.9 36.2 28.4C36.2 34.1 31.6 38.6 25.8 38.6H12.6V25.4Z"
                    fill={isDark ? '#CBD5E1' : '#525866'}
                  />
                </svg>
              )}

              {/* Animated specular sheen sweeping over the front face */}
              {isFront && !reducedMotion && (
                <div
                  ref={sheenRef}
                  className="absolute inset-y-0 left-0 w-[44%] pointer-events-none"
                  style={{
                    background: isDark
                      ? 'linear-gradient(90deg, transparent, rgba(255,255,255,0.28), transparent)'
                      : 'linear-gradient(90deg, transparent, rgba(255,255,255,0.78), transparent)',
                    willChange: 'transform',
                  }}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
